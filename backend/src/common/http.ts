import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { AppError } from './errors.ts';

export const asyncHandler = (handler: RequestHandler): RequestHandler => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};

export const validate = (schema: ZodType, source: 'body' | 'params' | 'query' = 'body'): RequestHandler =>
  (request, _response, next) => {
    const result = schema.safeParse(request[source]);
    if (!result.success) {
      next(new AppError('VALIDATION_ERROR', 'Request validation failed', 422, result.error.flatten()));
      return;
    }
    request[source] = result.data;
    next();
  };

export function parsePagination(input: Record<string, unknown>): { page: number; pageSize: number; skip: number } {
  const page = Math.max(1, Number(input.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(input.pageSize ?? 25)));
  return { page, pageSize, skip: (page - 1) * pageSize };
}
