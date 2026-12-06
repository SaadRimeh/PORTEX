import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/http.ts';
import { organizationScope, requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { conflict, notFound } from '../../common/errors.ts';

const params = z.object({ id: z.string().cuid() });
const readingSchema = z.object({ temperature: z.coerce.number().min(-60).max(80), minTemperature: z.coerce.number().min(-60).max(80), maxTemperature: z.coerce.number().min(-60).max(80), powerOn: z.boolean(), notes: z.string().max(500).optional() }).refine((data) => data.maxTemperature > data.minTemperature, { message: 'Maximum temperature must exceed minimum' });
export const reeferRouter = Router({ mergeParams: true });
reeferRouter.get('/:id/reefer-readings', requirePermission('container.read'), validate(params, 'params'), asyncHandler(async (request, response) => {
  const scope = organizationScope(request);
  const visit = await prisma.containerVisit.findFirst({ where: { id: request.params.id as string, ...(scope ? { container: { ownerOrganizationId: { in: scope } } } : {}) }, select: { id: true } });
  if (!visit) throw notFound('Container visit');
  response.json({ data: await prisma.reeferReading.findMany({ where: { containerVisitId: visit.id }, orderBy: { createdAt: 'desc' }, take: 500 }) });
}));
reeferRouter.post('/:id/reefer-readings', requirePermission('container.update'), validate(params, 'params'), validate(readingSchema), asyncHandler(async (request, response) => {
  const scope = organizationScope(request);
  const visit = await prisma.containerVisit.findFirst({ where: { id: request.params.id as string, ...(scope ? { container: { ownerOrganizationId: { in: scope } } } : {}) }, include: { container: true } });
  if (!visit) throw notFound('Container visit');
  if (!visit.reeferRequired) throw conflict('Container visit is not configured as reefer');
  const alert = !request.body.powerOn || request.body.temperature < request.body.minTemperature || request.body.temperature > request.body.maxTemperature;
  const containerNumber = visit.container.number;
  const reading = await prisma.$transaction(async (transaction) => {
    const created = await transaction.reeferReading.create({ data: { containerVisitId: visit.id, temperature: request.body.temperature, minTemperature: request.body.minTemperature, maxTemperature: request.body.maxTemperature, powerOn: request.body.powerOn, simulated: true, recordedById: request.auth!.id } });
    if (alert) {
      const recipients = await transaction.user.findMany({ where: { roles: { some: { role: { code: { in: ['operations','yard'] } } } } }, select: { id: true } });
      for (const recipient of recipients) await transaction.notification.create({ data: { userId: recipient.id, type: 'REEFER_ALERT', severity: 'CRITICAL', title: `Reefer alert ${containerNumber}`, message: request.body.powerOn ? `Temperature ${request.body.temperature}°C is outside ${request.body.minTemperature}–${request.body.maxTemperature}°C` : 'Power interruption recorded (simulated input)', entityType: 'ContainerVisit', entityId: visit.id, dedupeKey: `reefer:${visit.id}:${created.id}` } });
    }
    return created;
  });
  response.status(201).json({ data: { ...reading, alert, simulation: true } });
}));
