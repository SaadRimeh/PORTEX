import { Router, type Request } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { conflict, notFound } from '../../common/errors.ts';
import { assertContainerTransition } from '../containers/lifecycle.ts';
import { writeAudit } from '../../common/audit.ts';

const gateSchema = z.object({
  containerVisitId: z.string().cuid(), truckId: z.string().cuid(), driverId: z.string().cuid(), appointmentId: z.string().cuid().optional(),
  idempotencyKey: z.string().uuid(), sealNumber: z.string().max(64).optional(), conditionNotes: z.string().max(500).optional(),
});
export const gateRouter = Router();

async function completeGate(request: Request, direction: 'IN' | 'OUT') {
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.gateTransaction.findUnique({ where: { idempotencyKey: request.body.idempotencyKey } });
    if (existing) {
      const sameRequest = existing.direction === direction
        && existing.containerVisitId === request.body.containerVisitId
        && existing.truckId === request.body.truckId
        && existing.driverId === request.body.driverId
        && existing.appointmentId === (request.body.appointmentId ?? null);
      if (!sameRequest) throw conflict('Idempotency key was already used for a different gate operation');
      return existing;
    }
    await transaction.$queryRaw`SELECT id FROM "ContainerVisit" WHERE id = ${request.body.containerVisitId} FOR UPDATE`;
    const visit = await transaction.containerVisit.findUnique({ where: { id: request.body.containerVisitId }, include: { holds: { where: { status: 'ACTIVE' } }, occupancy: { include: { yardSlot: true } }, container: { select: { ownerOrganizationId: true } } } });
    if (!visit) throw notFound('Container visit');
    const nextStatus = direction === 'IN' ? 'GATE_IN' : 'GATE_OUT';
    assertContainerTransition(visit.category, visit.operationalStatus, nextStatus);
    if (direction === 'OUT') {
      if (visit.holds.length) throw conflict('Active holds prevent gate-out');
      if (visit.customsStatus !== 'APPROVED') throw conflict('Customs approval is required for gate-out');
      if (visit.paymentStatus !== 'CLEARED') throw conflict('Financial clearance is required for gate-out');
      if (visit.occupancy) {
        const source = visit.occupancy.yardSlot;
        await transaction.$queryRaw`SELECT id FROM "YardSlot" WHERE "blockId" = ${source.blockId} AND "bay" = ${source.bay} AND "row" = ${source.row} ORDER BY "tier" FOR UPDATE`;
        const blocker = await transaction.yardSlot.findFirst({ where: { blockId: source.blockId, bay: source.bay, row: source.row, tier: { gt: source.tier }, occupancy: { isNot: null } } });
        if (blocker) throw conflict('Container retrieval is blocked by an occupied upper tier');
        await transaction.yardOccupancy.delete({ where: { id: visit.occupancy.id } });
        await transaction.containerMovement.create({ data: { containerVisitId: visit.id, fromSlotId: visit.occupancy.yardSlotId, type: 'RETRIEVAL', reason: 'Gate-out retrieval', confirmedById: request.auth!.id, correlationId: request.requestId } });
      }
    }
    const verificationId = randomBytes(12).toString('base64url');
    const gateTransaction = await transaction.gateTransaction.create({ data: { verificationId, direction, containerVisitId: visit.id, truckId: request.body.truckId, driverId: request.body.driverId, ...(request.body.appointmentId ? { appointmentId: request.body.appointmentId } : {}), idempotencyKey: request.body.idempotencyKey, ...(request.body.sealNumber ? { sealNumber: request.body.sealNumber } : {}), ...(request.body.conditionNotes ? { conditionNotes: request.body.conditionNotes } : {}), completedById: request.auth!.id } });
    await transaction.containerVisit.update({ where: { id: visit.id }, data: { operationalStatus: nextStatus, version: { increment: 1 }, ...(direction === 'OUT' ? { departedAt: new Date() } : { arrivalAt: new Date() }) } });
    await transaction.containerStatusHistory.create({ data: { containerVisitId: visit.id, previousStatus: visit.operationalStatus, newStatus: nextStatus, operation: `GATE_${direction}`, changedById: request.auth!.id, correlationId: request.requestId } });
    if (request.body.appointmentId) await transaction.truckAppointment.update({ where: { id: request.body.appointmentId }, data: { status: 'COMPLETED' } });
    await transaction.outboxEvent.create({ data: { aggregateType: 'GateTransaction', aggregateId: gateTransaction.id, eventType: 'gate.transaction.completed', organizationId: visit.container.ownerOrganizationId, payload: { id: gateTransaction.id, containerVisitId: visit.id, direction } } });
    return gateTransaction;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

gateRouter.post('/in', requirePermission('gate.in'), validate(gateSchema), asyncHandler(async (request, response) => {
  const transaction = await completeGate(request, 'IN');
  await writeAudit({ actor: request.auth!, action: 'gate.in', entityType: 'GateTransaction', entityId: transaction.id, newValue: { verificationId: transaction.verificationId }, requestId: request.requestId });
  response.status(201).json({ data: transaction });
}));
gateRouter.post('/out', requirePermission('gate.out'), validate(gateSchema), asyncHandler(async (request, response) => {
  const transaction = await completeGate(request, 'OUT');
  await writeAudit({ actor: request.auth!, action: 'gate.out', entityType: 'GateTransaction', entityId: transaction.id, newValue: { verificationId: transaction.verificationId }, requestId: request.requestId });
  response.status(201).json({ data: transaction });
}));
gateRouter.get('/transactions', requirePermission('gate.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.gateTransaction.findMany({ take: 100, orderBy: { completedAt: 'desc' }, include: { containerVisit: { include: { container: true } }, truck: true, driver: true } }) })));
gateRouter.get('/appointments', requirePermission('gate.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.truckAppointment.findMany({ take: 100, orderBy: { startsAt: 'asc' }, include: { truck: true, driver: true } }) })));
gateRouter.get('/trucks', requirePermission('gate.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.truck.findMany({ take: 200, orderBy: { plateNumber: 'asc' } }) })));
gateRouter.get('/drivers', requirePermission('gate.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.driver.findMany({ take: 200, orderBy: { name: 'asc' }, select: { id: true, name: true, identityRef: true, licenseNumber: true, contactMasked: true } }) })));
