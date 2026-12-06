import { Router } from 'express';
import { asyncHandler } from '../../common/http.ts';
import { requirePermission, organizationScope } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';

export const dashboardRouter = Router();

dashboardRouter.get('/', requirePermission('dashboard.read'), asyncHandler(async (request, response) => {
  const scope = organizationScope(request);
  const visitWhere = scope ? { container: { ownerOrganizationId: { in: scope } } } : {};
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const [containersInTerminal, categoryRows, activeHolds, pendingInspections, occupiedSlots, totalSlots, activeWorkOrders, berthedVessels, outstanding, dailyGate, recentMoves] = await Promise.all([
    prisma.containerVisit.count({ where: { ...visitWhere, operationalStatus: { notIn: ['GATE_OUT', 'DEPARTED'] } } }),
    prisma.containerVisit.groupBy({ by: ['category'], where: { ...visitWhere, operationalStatus: { notIn: ['GATE_OUT', 'DEPARTED'] } }, _count: true }),
    prisma.containerHold.count({ where: { status: 'ACTIVE', ...(scope ? { containerVisit: visitWhere } : {}) } }),
    prisma.customsDeclaration.count({ where: { status: { in: ['PENDING', 'INSPECTION_REQUIRED', 'UNDER_INSPECTION'] }, ...(scope ? { containerVisit: visitWhere } : {}) } }),
    prisma.yardOccupancy.count({ where: scope ? { containerVisit: visitWhere } : {} }), prisma.yardSlot.count({ where: { enabled: true } }),
    prisma.operationalWorkOrder.count({ where: { status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS'] }, ...(scope ? { containerVisit: visitWhere } : {}) } }),
    prisma.vesselVisit.count({ where: { status: { in: ['ARRIVED', 'OPERATING'] } } }),
    prisma.invoice.aggregate({ where: { status: { in: ['ISSUED', 'PARTIALLY_PAID'] }, ...(scope ? { organizationId: { in: scope } } : {}) }, _sum: { total: true, paidAmount: true } }),
    prisma.gateTransaction.groupBy({ by: ['direction'], where: { completedAt: { gte: today }, ...(scope ? { containerVisit: visitWhere } : {}) }, _count: true }),
    prisma.containerMovement.count({ where: { createdAt: { gte: today }, ...(scope ? { containerVisit: visitWhere } : {}) } }),
  ]);
  const categories = Object.fromEntries(categoryRows.map((row) => [row.category, row._count]));
  const gate = Object.fromEntries(dailyGate.map((row) => [row.direction, row._count]));
  const outstandingAmount = outstanding._sum.total?.minus(outstanding._sum.paidAmount ?? 0).toString() ?? '0';
  response.json({ data: { containersInTerminal, occupiedTeu: occupiedSlots, occupancyPercent: totalSlots ? Number(((occupiedSlots / totalSlots) * 100).toFixed(1)) : 0, availableSlots: Math.max(0, totalSlots - occupiedSlots), categories, berthedVessels, activeHolds, pendingInspections, activeWorkOrders, outstandingAmount, currency: 'USD', dailyGateIn: gate.IN ?? 0, dailyGateOut: gate.OUT ?? 0, dailyMoves: recentMoves } });
}));
