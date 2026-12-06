import type { RequestHandler } from 'express';
import { AppError } from '../common/errors.ts';
import { verifyAccessToken } from '../modules/auth/auth.service.ts';

export const authenticate: RequestHandler = async (request, _response, next) => {
  try {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new AppError('AUTHENTICATION_REQUIRED', 'Bearer access token required', 401);
    request.auth = await verifyAccessToken(header.slice(7));
    next();
  } catch (error) {
    next(error);
  }
};
