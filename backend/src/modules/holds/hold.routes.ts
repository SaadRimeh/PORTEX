import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission, organizationScope } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { notFound, conflict } from '../../common/errors.ts';
import { writeAudit } from '../../common/audit.ts';

const holdSchema = z.object({ type: z.enum(['CUSTOMS', 'FINANCIAL', 'OPERATIONAL', 'SECURITY', 'DAMAGE', 'DOCUMENTATION']), reason: z.string().trim().min(3).max(500) });
const releaseSchema = z.object({ reason: z.string().trim().min(3).max(500) });
const params = z.object({ id: z.string().cuid(), holdId: z.string().cuid().optional() });

export const holdRouter = Router({ mergeParams: true });

holdRouter.get('/:id/holds', requirePermission('container.read'), validate(params, 'params'), asyncHandler(async (request, response) => {
  const scope = organizationScope(request);
  const visit = await prisma.containerVisit.findFirst({ where: { id: request.params.id as string, ...(scope ? { container: { ownerOrganizationId: { in: scope } } } : {}) } });
  if (!visit) throw notFound('Container visit');
  response.json({ data: await prisma.containerHold.findMany({ where: { containerVisitId: visit.id }, orderBy: { createdAt: 'desc' } }) });
}));

holdRouter.post('/:id/holds', requirePermission('container.update'), validate(params, 'params'), validate(holdSchema), asyncHandler(async (request, response) => {
  const hold = await prisma.containerHold.create({ data: { containerVisitId: request.params.id as string, type: request.body.type, reason: request.body.reason, createdById: request.auth!.id } });
  await writeAudit({ actor: request.auth!, action: 'hold.create', entityType: 'ContainerHold', entityId: hold.id, newValue: { type: hold.type, reason: hold.reason }, requestId: request.requestId });
  response.status(201).json({ data: hold });
}));

holdRouter.post('/:id/holds/:holdId/release', requirePermission('container.release'), validate(params, 'params'), validate(releaseSchema), asyncHandler(async (request, response) => {
  const hold = await prisma.containerHold.findFirst({ where: { id: request.params.holdId as string, containerVisitId: request.params.id as string } });
  if (!hold) throw notFound('Hold');
  if (hold.status === 'RELEASED') throw conflict('Hold has already been released');
  const updated = await prisma.containerHold.update({ where: { id: hold.id }, data: { status: 'RELEASED', releasedById: request.auth!.id, releasedAt: new Date(), releaseReason: request.body.reason } });
  await writeAudit({ actor: request.auth!, action: 'hold.release', entityType: 'ContainerHold', entityId: hold.id, previousValue: { status: hold.status }, newValue: { status: updated.status }, reason: request.body.reason, requestId: request.requestId });
  response.json({ data: updated });
}));
