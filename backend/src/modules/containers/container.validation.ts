import { z } from 'zod';
import { isValidIso6346 } from '../../common/identifiers.ts';

export const createContainerSchema = z.object({
  number: z.string().transform((value) => value.toUpperCase().replace(/[\s-]/g, '')).refine(isValidIso6346, 'Invalid ISO 6346 container number'),
  isoSizeType: z.string().regex(/^\d{2}[A-Z0-9]{2}$/),
  sizeFeet: z.union([z.literal(20), z.literal(40), z.literal(45)]),
  heightCode: z.string().min(1).max(8),
  equipmentType: z.enum(['DRY', 'REEFER', 'HAZARDOUS', 'TANK', 'OPEN_TOP', 'FLAT_RACK', 'OUT_OF_GAUGE']),
  category: z.enum(['IMPORT', 'EXPORT', 'TRANSSHIPMENT', 'EMPTY']),
  ownerOrganizationId: z.string().cuid().optional(),
  shippingLineId: z.string().cuid().optional(),
  vesselVisitId: z.string().cuid().optional(),
  billOfLading: z.string().trim().max(64).optional(),
  bookingNumber: z.string().trim().max(64).optional(),
  sealNumber: z.string().trim().max(64).optional(),
  grossWeightKg: z.coerce.number().positive().max(100_000).optional(),
  cargoDescription: z.string().trim().max(500).optional(),
  origin: z.string().trim().max(80).optional(),
  destination: z.string().trim().max(80).optional(),
  reeferRequired: z.boolean().default(false),
  requiredTemperature: z.coerce.number().min(-40).max(30).optional(),
  hazardousClass: z.string().max(16).optional(),
  outOfGauge: z.boolean().default(false),
});

export const transitionSchema = z.object({
  nextStatus: z.enum(['EXPECTED', 'BOOKED', 'ARRIVED', 'GATE_IN', 'DISCHARGED', 'IN_YARD', 'READY_TO_LOAD', 'LOADED', 'RELEASED', 'GATE_OUT', 'DEPARTED']),
  reason: z.string().trim().max(500).optional(),
});

export const slotAssignmentSchema = z.object({
  slotId: z.string().cuid(),
  reason: z.string().trim().min(3).max(500),
});

export const idParamSchema = z.object({ id: z.string().cuid() });
