import type { RequestHandler } from 'express';
import { forbidden } from '../common/errors.ts';

export const requirePermission = (...permissions: string[]): RequestHandler => (request, _response, next) => {
  if (!request.auth || !permissions.every((permission) => request.auth?.permissions.includes(permission))) {
    next(forbidden());
    return;
  }
  next();
};

export function organizationScope(request: Express.Request): string[] | undefined {
  if (!request.auth?.roles.includes('agent')) return undefined;
  if (request.auth.organizationIds.length === 0) throw forbidden('Shipping agent account is not assigned to an organization');
  return request.auth.organizationIds;
}
