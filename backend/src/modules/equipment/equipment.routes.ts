import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { conflict, notFound } from '../../common/errors.ts';

const equipmentSchema = z.object({ code: z.string().min(2).max(32), name: z.string().min(2).max(100), type: z.enum(['STS', 'RTG', 'RMG', 'REACH_STACKER', 'TERMINAL_TRACTOR', 'FORKLIFT', 'EMPTY_HANDLER', 'WEIGHBRIDGE']), manufacturer: z.string().max(80).optional(), model: z.string().max(80).optional(), serialNumber: z.string().max(80).optional(), ratedCapacityKg: z.coerce.number().positive().optional(), location: z.string().max(80).optional() });
const assignmentSchema = z.object({ assignedToId: z.string().cuid().optional(), workOrderId: z.string().cuid().optional() });
const maintenanceSchema = z.object({ equipmentId: z.string().cuid(), type: z.enum(['PREVENTIVE', 'CORRECTIVE', 'EMERGENCY', 'INSPECTION']), priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']), description: z.string().min(3).max(1000), plannedAt: z.coerce.date().optional(), assignedToId: z.string().cuid().optional() });
const idSchema = z.object({ id: z.string().cuid() });
export const equipmentRouter = Router();

equipmentRouter.post('/equipment', requirePermission('equipment.manage'), validate(equipmentSchema), asyncHandler(async (request, response) => response.status(201).json({ data: await prisma.equipment.create({ data: request.body }) })));
equipmentRouter.post('/equipment/:id/assign', requirePermission('equipment.manage'), validate(idSchema, 'params'), validate(assignmentSchema), asyncHandler(async (request, response) => {
  const assignment = await prisma.$transaction(async (transaction) => {
    const equipmentId = request.params.id as string;
    await transaction.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${equipmentId} FOR UPDATE`;
    const equipment = await transaction.equipment.findUnique({ where: { id: equipmentId } });
    if (!equipment) throw notFound('Equipment');
    if (!['AVAILABLE', 'IDLE'].includes(equipment.state)) throw conflict('Equipment is not available for assignment');
    const active = await transaction.equipmentAssignment.findFirst({ where: { equipmentId: equipment.id, active: true } });
    if (active) throw conflict('Equipment already has an active assignment');
    const created = await transaction.equipmentAssignment.create({ data: { equipmentId: equipment.id, ...request.body } });
    await transaction.equipment.update({ where: { id: equipment.id }, data: { state: 'ASSIGNED', version: { increment: 1 } } });
    return created;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  response.status(201).json({ data: assignment });
}));
equipmentRouter.post('/maintenance', requirePermission('maintenance.create'), validate(maintenanceSchema), asyncHandler(async (request, response) => {
  const reference = `MWO-${String(Date.now()).slice(-10)}`;
  response.status(201).json({ data: await prisma.maintenanceWorkOrder.create({ data: { reference, ...request.body } }) });
}));
