import { Router } from 'express';
import { asyncHandler } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';

export const yardRouter = Router();
yardRouter.get('/map', requirePermission('yard.read'), asyncHandler(async (_request, response) => {
  const blocks = await prisma.yardBlock.findMany({ orderBy: { code: 'asc' }, include: { slots: { orderBy: [{ bay: 'asc' }, { row: 'asc' }, { tier: 'asc' }], include: { occupancy: { include: { containerVisit: { include: { container: true } } } } } } } });
  response.json({ data: blocks });
}));
