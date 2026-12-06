import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Router } from 'express';
import { asyncHandler } from '../../common/http.ts';
import { requirePermission, organizationScope } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

async function* formatContainerRows(source: AsyncIterable<Record<string, unknown>>): AsyncGenerator<string> {
  yield '\uFEFFContainer,Category,Operational Status,Customs Status,Payment Status,Yard Position,Owner,Updated UTC\r\n';
  for await (const row of source) yield [row.number,row.category,row.status,row.customs,row.payment,row.slot,row.owner,row.updatedAt].map(csvCell).join(',') + '\r\n';
}

export const reportRouter = Router();
reportRouter.get('/containers.csv', requirePermission('report.read'), asyncHandler(async (request, response) => {
  const scope = organizationScope(request);
  const visits = await prisma.containerVisit.findMany({ where: { ...(scope ? { container: { ownerOrganizationId: { in: scope } } } : {}) }, take: 10_000, orderBy: { updatedAt: 'desc' }, include: { container: { include: { ownerOrganization: true } }, occupancy: { include: { yardSlot: true } } } });
  const rows = visits.map((visit) => ({ number: visit.container.number, category: visit.category, status: visit.operationalStatus, customs: visit.customsStatus, payment: visit.paymentStatus, slot: visit.occupancy?.yardSlot.code ?? '', owner: visit.container.ownerOrganization?.name ?? '', updatedAt: visit.updatedAt.toISOString() }));
  response.setHeader('content-type', 'text/csv; charset=utf-8');
  response.setHeader('content-disposition', `attachment; filename="portex-containers-${new Date().toISOString().slice(0,10)}.csv"`);
  await pipeline(Readable.from(rows), formatContainerRows, response);
}));
