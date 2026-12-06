import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';
import { prisma } from '../../infrastructure/database.ts';
import { conflict } from '../../common/errors.ts';
import { isValidImoNumber } from '../../common/identifiers.ts';

const vesselSchema = z.object({ name: z.string().min(2).max(120), imoNumber: z.string().refine(isValidImoNumber, 'Invalid IMO number'), mmsi: z.string().regex(/^\d{9}$/).optional(), callSign: z.string().max(12).optional(), flag: z.string().max(60).optional(), type: z.string().max(60).optional(), loaMeters: z.coerce.number().positive().max(500), beamMeters: z.coerce.number().positive().max(100).optional(), draftMeters: z.coerce.number().positive().max(40), teuCapacity: z.coerce.number().int().positive().optional(), shippingLineId: z.string().cuid().optional() });
const visitSchema = z.object({ vesselId: z.string().cuid(), voyageNumber: z.string().min(2).max(40), eta: z.coerce.date(), etd: z.coerce.date(), expectedImport: z.coerce.number().int().nonnegative().default(0), expectedExport: z.coerce.number().int().nonnegative().default(0), expectedTransshipment: z.coerce.number().int().nonnegative().default(0) }).refine((data) => data.etd > data.eta, { message: 'ETD must be after ETA', path: ['etd'] });
const reservationSchema = z.object({ berthId: z.string().cuid(), vesselVisitId: z.string().cuid(), startsAt: z.coerce.date(), endsAt: z.coerce.date(), bufferMinutes: z.coerce.number().int().min(0).max(1440).default(30) }).refine((data) => data.endsAt > data.startsAt, { message: 'End must be after start', path: ['endsAt'] });
const reservationParamsSchema = z.object({ reservationId: z.string().cuid() });
const reservationUpdateSchema = z.object({ berthId: z.string().cuid(), startsAt: z.coerce.date(), endsAt: z.coerce.date(), bufferMinutes: z.coerce.number().int().min(0).max(1440) }).refine((data) => data.endsAt > data.startsAt, { message: 'End must be after start', path: ['endsAt'] });
export const vesselRouter = Router();

vesselRouter.post('/vessels', requirePermission('vessel.create'), validate(vesselSchema), asyncHandler(async (request, response) => response.status(201).json({ data: await prisma.vessel.create({ data: request.body }) })));
vesselRouter.post('/vessel-visits', requirePermission('vessel.plan'), validate(visitSchema), asyncHandler(async (request, response) => response.status(201).json({ data: await prisma.vesselVisit.create({ data: request.body }) })));
vesselRouter.post('/berths/reservations', requirePermission('berth.assign'), validate(reservationSchema), asyncHandler(async (request, response) => {
  const reservation = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT id FROM "Berth" WHERE id = ${request.body.berthId} FOR UPDATE`;
    const [berth, visit, overlap] = await Promise.all([
      transaction.berth.findUniqueOrThrow({ where: { id: request.body.berthId } }),
      transaction.vesselVisit.findUniqueOrThrow({ where: { id: request.body.vesselVisitId }, include: { vessel: true } }),
      transaction.berthReservation.findFirst({ where: { berthId: request.body.berthId, status: { not: 'CANCELLED' }, startsAt: { lt: request.body.endsAt }, endsAt: { gt: request.body.startsAt } } }),
    ]);
    if (overlap) throw conflict('Berth reservation overlaps an existing reservation');
    if (visit.vessel.loaMeters.greaterThan(berth.lengthMeters)) throw conflict('Vessel length exceeds berth capacity');
    if (visit.vessel.draftMeters.greaterThan(berth.maxDraftMeters)) throw conflict('Vessel draft exceeds berth limit');
    return transaction.berthReservation.create({ data: request.body });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  response.status(201).json({ data: reservation });
}));

vesselRouter.patch('/berths/reservations/:reservationId', requirePermission('berth.assign'), validate(reservationParamsSchema, 'params'), validate(reservationUpdateSchema), asyncHandler(async (request, response) => {
  const reservationId = String(request.params.reservationId);
  const reservation = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT id FROM "Berth" WHERE id = ${request.body.berthId} FOR UPDATE`;
    const existing = await transaction.berthReservation.findUniqueOrThrow({ where: { id: reservationId }, include: { vesselVisit: { include: { vessel: true } } } });
    const [berth, overlap] = await Promise.all([
      transaction.berth.findUniqueOrThrow({ where: { id: request.body.berthId } }),
      transaction.berthReservation.findFirst({ where: { id: { not: reservationId }, berthId: request.body.berthId, status: { not: 'CANCELLED' }, startsAt: { lt: request.body.endsAt }, endsAt: { gt: request.body.startsAt } } }),
    ]);
    if (overlap) throw conflict('Berth reservation overlaps an existing reservation');
    if (existing.vesselVisit.vessel.loaMeters.greaterThan(berth.lengthMeters)) throw conflict('Vessel length exceeds berth capacity');
    if (existing.vesselVisit.vessel.draftMeters.greaterThan(berth.maxDraftMeters)) throw conflict('Vessel draft exceeds berth limit');
    return transaction.berthReservation.update({ where: { id: reservationId }, data: request.body });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  response.json({ data: reservation });
}));

vesselRouter.post('/berths/reservations/:reservationId/cancel', requirePermission('berth.assign'), validate(reservationParamsSchema, 'params'), asyncHandler(async (request, response) => {
  const reservation = await prisma.berthReservation.update({ where: { id: String(request.params.reservationId) }, data: { status: 'CANCELLED' } });
  response.json({ data: reservation });
}));
