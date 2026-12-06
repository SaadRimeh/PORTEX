import { Router, type Request } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/http.ts';
import { organizationScope, requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { conflict, notFound } from '../../common/errors.ts';
import { writeAudit } from '../../common/audit.ts';

const createSchema = z.object({ containerVisitId: z.string().cuid(), reference: z.string().trim().min(3).max(64), notes: z.string().max(1000).optional() });
const idSchema = z.object({ id: z.string().cuid() });
const decisionSchema = z.object({ notes: z.string().max(1000).optional(), reason: z.string().min(3).max(500).optional() });
export const customsRouter = Router();

customsRouter.get('/', requirePermission('customs.inspect'), asyncHandler(async (request, response) => {
  const scope = organizationScope(request);
  response.json({ data: await prisma.customsDeclaration.findMany({ where: scope ? { containerVisit: { container: { ownerOrganizationId: { in: scope } } } } : {}, take: 100, orderBy: { submittedAt: 'desc' }, include: { containerVisit: { include: { container: true } } } }) });
}));

customsRouter.post('/', requirePermission('customs.inspect'), validate(createSchema), asyncHandler(async (request, response) => {
  const scope = organizationScope(request);
  const declaration = await prisma.$transaction(async (transaction) => {
    const visit = await transaction.containerVisit.findFirst({ where: { id: request.body.containerVisitId, ...(scope ? { container: { ownerOrganizationId: { in: scope } } } : {}) }, include: { container: { select: { ownerOrganizationId: true } } } });
    if (!visit) throw notFound('Container visit');
    const created = await transaction.customsDeclaration.create({ data: { ...request.body, status: 'PENDING' } });
    await transaction.containerVisit.update({ where: { id: request.body.containerVisitId }, data: { customsStatus: 'PENDING' } });
    await transaction.outboxEvent.create({ data: { aggregateType: 'CustomsDeclaration', aggregateId: created.id, eventType: 'customs.submitted', organizationId: visit.container.ownerOrganizationId, payload: { id: created.id, containerVisitId: visit.id, status: created.status } } });
    return created;
  });
  await writeAudit({ actor: request.auth!, action: 'customs.submit', entityType: 'CustomsDeclaration', entityId: declaration.id, newValue: { reference: declaration.reference }, requestId: request.requestId });
  response.status(201).json({ data: declaration });
}));

async function decide(request: Request, status: 'APPROVED' | 'REJECTED') {
  return prisma.$transaction(async (transaction) => {
    const declaration = await transaction.customsDeclaration.findUnique({ where: { id: request.params.id as string }, include: { containerVisit: { include: { container: { select: { ownerOrganizationId: true } } } } } });
    if (!declaration) throw notFound('Customs declaration');
    if (declaration.status === 'APPROVED' || declaration.status === 'REJECTED') throw conflict('Customs decision is final');
    const updated = await transaction.customsDeclaration.update({ where: { id: declaration.id }, data: { status, decisionAt: new Date(), officerId: request.auth!.id, ...(request.body.notes ? { notes: request.body.notes } : {}), ...(status === 'REJECTED' ? { rejectionReason: request.body.reason ?? 'Rejected by customs officer' } : {}) } });
    await transaction.containerVisit.update({ where: { id: declaration.containerVisitId }, data: { customsStatus: status } });
    await transaction.outboxEvent.create({ data: { aggregateType: 'CustomsDeclaration', aggregateId: declaration.id, eventType: 'customs.status.changed', organizationId: declaration.containerVisit.container.ownerOrganizationId, payload: { id: declaration.id, containerVisitId: declaration.containerVisitId, status } } });
    return updated;
  });
}

customsRouter.post('/:id/approve', requirePermission('customs.approve'), validate(idSchema, 'params'), validate(decisionSchema), asyncHandler(async (request, response) => {
  const declaration = await decide(request, 'APPROVED');
  await writeAudit({ actor: request.auth!, action: 'customs.approve', entityType: 'CustomsDeclaration', entityId: declaration.id, newValue: { status: 'APPROVED' }, requestId: request.requestId });
  response.json({ data: declaration });
}));

customsRouter.post('/:id/reject', requirePermission('customs.approve'), validate(idSchema, 'params'), validate(decisionSchema), asyncHandler(async (request, response) => {
  const declaration = await decide(request, 'REJECTED');
  await writeAudit({ actor: request.auth!, action: 'customs.reject', entityType: 'CustomsDeclaration', entityId: declaration.id, newValue: { status: 'REJECTED' }, ...(request.body.reason ? { reason: request.body.reason } : {}), requestId: request.requestId });
  response.json({ data: declaration });
}));
