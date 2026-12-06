import { Router } from 'express';
import { env } from '../../config/env.ts';
import { asyncHandler, validate } from '../../common/http.ts';
import { authenticate } from '../../middlewares/authenticate.ts';
import { changePasswordSchema, loginSchema } from './auth.validation.ts';
import { changePassword, login, revokeAllSessions, revokeRefreshToken, rotateRefreshToken } from './auth.service.ts';

export const authRouter = Router();
const cookieName = 'portex_refresh';
const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: env.COOKIE_SECURE,
  path: '/api/v1/auth',
  maxAge: env.REFRESH_TTL_DAYS * 86_400_000,
};

authRouter.post('/login', validate(loginSchema), asyncHandler(async (request, response) => {
  const userAgent = request.get('user-agent');
  const tokens = await login(request.body.username, request.body.password, {
    ...(request.ip ? { ipAddress: request.ip } : {}),
    ...(userAgent ? { userAgent } : {}),
  });
  response.cookie(cookieName, tokens.refreshToken, cookieOptions);
  response.json({ data: { accessToken: tokens.accessToken, expiresInSeconds: tokens.expiresInSeconds, user: tokens.user } });
}));

authRouter.post('/refresh', asyncHandler(async (request, response) => {
  const token = request.cookies[cookieName] as string | undefined;
  if (!token) { response.status(401).json({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Refresh cookie required' } }); return; }
  const userAgent = request.get('user-agent');
  const tokens = await rotateRefreshToken(token, {
    ...(request.ip ? { ipAddress: request.ip } : {}),
    ...(userAgent ? { userAgent } : {}),
  });
  response.cookie(cookieName, tokens.refreshToken, cookieOptions);
  response.json({ data: { accessToken: tokens.accessToken, expiresInSeconds: tokens.expiresInSeconds, user: tokens.user } });
}));

authRouter.post('/logout', asyncHandler(async (request, response) => {
  const token = request.cookies[cookieName] as string | undefined;
  if (token) await revokeRefreshToken(token);
  response.clearCookie(cookieName, cookieOptions).status(204).end();
}));

authRouter.post('/logout-all', authenticate, asyncHandler(async (request, response) => {
  await revokeAllSessions(request.auth!.id);
  response.clearCookie(cookieName, cookieOptions).status(204).end();
}));

authRouter.post('/change-password', authenticate, validate(changePasswordSchema), asyncHandler(async (request, response) => {
  await changePassword(request.auth!, request.body.currentPassword, request.body.newPassword, {
    requestId: request.requestId,
    ...(request.ip ? { ipAddress: request.ip } : {}),
  });
  response.clearCookie(cookieName, cookieOptions).status(204).end();
}));

authRouter.get('/me', authenticate, (request, response) => response.json({ data: request.auth }));
