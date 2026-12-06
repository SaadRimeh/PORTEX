import { createHash } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';

const ediSchema = z.object({ type: z.enum(['BAPLIE','COPRAR','COARRI','CODECO']), content: z.string().min(10).max(2_000_000) });
export const integrationRouter = Router();

integrationRouter.post('/edi/preview', requirePermission('container.create'), validate(ediSchema), asyncHandler(async (request, response) => {
  const normalized = request.body.content.replace(/\r\n/g, '\n').trim();
  const segments = normalized.split(/[\n']/).map((segment: string) => segment.trim()).filter(Boolean);
  const errors: Array<{ segment: number; message: string }> = [];
  if (!segments.some((segment: string) => segment.startsWith('UNH+'))) errors.push({ segment: 0, message: 'UNH message header is missing' });
  const equipmentSegments = segments.filter((segment: string) => /^(EQD|LOC|MEA|RFF|DTM)\+/.test(segment));
  const containerNumbers = [...new Set(equipmentSegments.flatMap((segment: string) => segment.match(/[A-Z]{4}\d{7}/g) ?? []))];
  response.json({ data: { simulation: true, compliance: 'Limited demonstration parser; not full EDIFACT compliance', type: request.body.type, fingerprint: createHash('sha256').update(normalized).digest('hex'), segmentCount: segments.length, recognizedSegments: equipmentSegments.length, containerNumbers, errors, canImport: errors.length === 0 } });
}));
