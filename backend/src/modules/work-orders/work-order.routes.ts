import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { conflict, notFound } from '../../common/errors.ts';

const createSchema = z.object({ type: z.enum(['DISCHARGE', 'LOADING', 'YARD_PLACEMENT', 'RELOCATION', 'RETRIEVAL', 'GATE_DELIVERY', 'CUSTOMS_INSPECTION', 'EQUIPMENT_MAINTENANCE']), priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']), containerVisitId: z.string().cuid().optional(), source: z.string().max(80).optional(), destination: z.string().max(80).optional(), assignedUserId: z.string().cuid().optional(), assignedEquipmentId: z.string().cuid().optional(), plannedStart: z.coerce.date().optional(), notes: z.string().max(1000).optional() });
const idSchema = z.object({ id: z.string().cuid() });
const completeSchema = z.object({ notes: z.string().max(1000).optional() });
export const workOrderRouter = Router();
workOrderRouter.post('/', requirePermission('workorder.create'), validate(createSchema), asyncHandler(async (request, response) => {
  const reference = `WO-${String(Date.now()).slice(-10)}`;
  const status = request.body.assignedUserId || request.body.assignedEquipmentId ? 'ASSIGNED' : 'PENDING';
  const workOrder = await prisma.operationalWorkOrder.create({ data: { reference, ...request.body, status, histories: { create: { newStatus: status, changedById: request.auth!.id, notes: 'Work order created' } } } });
  response.status(201).json({ data: workOrder });
}));
workOrderRouter.post('/:id/complete', requirePermission('workorder.complete'), validate(idSchema, 'params'), validate(completeSchema), asyncHandler(async (request, response) => {
  const workOrder = await prisma.$transaction(async (transaction) => {
    const workOrderId = request.params.id as string;
    await transaction.$queryRaw`SELECT id FROM "OperationalWorkOrder" WHERE id = ${workOrderId} FOR UPDATE`;
    const current = await transaction.operationalWorkOrder.findUnique({ where: { id: workOrderId } });
    if (!current) throw notFound('Work order');
    if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(current.status)) throw conflict('Work order is already final');
    const updated = await transaction.operationalWorkOrder.update({ where: { id: current.id }, data: { status: 'COMPLETED', completedAt: new Date(), version: { increment: 1 }, ...(request.body.notes ? { notes: request.body.notes } : {}) } });
    await transaction.workOrderHistory.create({ data: { workOrderId: current.id, previousStatus: current.status, newStatus: 'COMPLETED', changedById: request.auth!.id, ...(request.body.notes ? { notes: request.body.notes } : {}) } });
    await transaction.outboxEvent.create({ data: { aggregateType: 'OperationalWorkOrder', aggregateId: current.id, eventType: 'workorder.updated', payload: { id: current.id, status: 'COMPLETED' } } });
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  response.json({ data: workOrder });
}));
