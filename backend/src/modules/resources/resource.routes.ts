import { Router } from 'express';
import { asyncHandler, parsePagination } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';

export const resourceRouter = Router();

resourceRouter.get('/vessels', requirePermission('vessel.read'), asyncHandler(async (request, response) => {
  const { page, pageSize, skip } = parsePagination(request.query);
  const [items, total] = await Promise.all([prisma.vessel.findMany({ skip, take: pageSize, where: { deletedAt: null }, orderBy: { name: 'asc' }, include: { shippingLine: true, visits: { take: 3, orderBy: { eta: 'desc' } } } }), prisma.vessel.count({ where: { deletedAt: null } })]);
  response.json({ data: { items, meta: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) } } });
}));
resourceRouter.get('/vessel-visits', requirePermission('vessel.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.vesselVisit.findMany({ take: 100, orderBy: { eta: 'asc' }, include: { vessel: true, reservations: { include: { berth: true } } } }) })));
resourceRouter.get('/berths', requirePermission('berth.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.berth.findMany({ orderBy: { code: 'asc' }, include: { reservations: { where: { endsAt: { gte: new Date() } }, include: { vesselVisit: { include: { vessel: true } } } } } }) })));
resourceRouter.get('/equipment', requirePermission('equipment.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.equipment.findMany({ where: { deletedAt: null }, orderBy: { code: 'asc' }, include: { assignments: { where: { active: true } }, maintenance: { where: { status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS'] } } } } }) })));
resourceRouter.get('/maintenance', requirePermission('maintenance.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.maintenanceWorkOrder.findMany({ take: 100, orderBy: { createdAt: 'desc' }, include: { equipment: true } }) })));
resourceRouter.get('/work-orders', requirePermission('workorder.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.operationalWorkOrder.findMany({ take: 200, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], include: { containerVisit: { include: { container: true } } } }) })));
resourceRouter.get('/notifications', asyncHandler(async (request, response) => response.json({ data: await prisma.notification.findMany({ where: { userId: request.auth!.id }, take: 100, orderBy: { createdAt: 'desc' } }) })));
resourceRouter.get('/audit', requirePermission('audit.read'), asyncHandler(async (_request, response) => response.json({ data: await prisma.auditLog.findMany({ take: 200, orderBy: { createdAt: 'desc' } }) })));
