import { createHash, randomBytes, randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import { SignJWT, jwtVerify } from 'jose';
import { prisma } from '../../infrastructure/database.ts';
import { env } from '../../config/env.ts';
import { writeAudit } from '../../common/audit.ts';
import { AppError, conflict } from '../../common/errors.ts';
import type { AuthenticatedUser, AuthTokens } from './auth.types.ts';

const jwtKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const ACCESS_TTL_SECONDS = 15 * 60;
const LOCK_AFTER_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function buildPrincipal(userId: string): Promise<AuthenticatedUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      memberships: true,
    },
  });
  if (!user || !user.active || user.deletedAt) throw new AppError('AUTHENTICATION_REQUIRED', 'Account is unavailable', 401);
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    roles: user.roles.map(({ role }) => role.code),
    permissions: [...new Set(user.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.code)))],
    organizationIds: user.memberships.map(({ organizationId }) => organizationId),
    sessionVersion: user.version,
  };
}

async function signAccessToken(principal: AuthenticatedUser): Promise<string> {
  return new SignJWT({
    username: principal.username,
    displayName: principal.displayName,
    roles: principal.roles,
    permissions: principal.permissions,
    organizationIds: principal.organizationIds,
    sessionVersion: principal.sessionVersion,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(principal.id)
    .setIssuer('portex')
    .setAudience('portex-web')
    .setIssuedAt()
    .setExpirationTime(env.JWT_ACCESS_TTL)
    .setJti(randomUUID())
    .sign(jwtKey);
}

async function issueTokens(userId: string, metadata: { ipAddress?: string; userAgent?: string }, familyId: string = randomUUID()): Promise<AuthTokens> {
  const principal = await buildPrincipal(userId);
  const refreshToken = randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + env.REFRESH_TTL_DAYS * 86_400_000);
  await prisma.refreshSession.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt,
      ...(metadata.ipAddress ? { ipAddress: metadata.ipAddress } : {}),
      ...(metadata.userAgent ? { userAgent: metadata.userAgent } : {}),
    },
  });
  const safeUser: AuthTokens['user'] = {
    id: principal.id,
    username: principal.username,
    displayName: principal.displayName,
    roles: principal.roles,
    permissions: principal.permissions,
    organizationIds: principal.organizationIds,
  };
  return { accessToken: await signAccessToken(principal), refreshToken, expiresInSeconds: ACCESS_TTL_SECONDS, user: safeUser };
}

export async function login(username: string, password: string, metadata: { ipAddress?: string; userAgent?: string }): Promise<AuthTokens> {
  const normalizedUsername = username.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { username: normalizedUsername } });
  const now = new Date();
  const valid = user ? await argon2.verify(user.passwordHash, password) : false;

  if (!user || !user.active || user.deletedAt || !valid || (user.lockedUntil && user.lockedUntil > now)) {
    await prisma.loginAttempt.create({
      data: {
        username: normalizedUsername,
        success: false,
        reason: user?.lockedUntil && user.lockedUntil > now ? 'LOCKED' : 'INVALID_CREDENTIALS',
        ...(metadata.ipAddress ? { ipAddress: metadata.ipAddress } : {}),
      },
    });
    if (user && valid && user.lockedUntil && user.lockedUntil > now) throw new AppError('ACCOUNT_LOCKED', 'Account is temporarily locked', 423);
    if (user) {
      const failedLoginCount = user.failedLoginCount + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount,
          ...(failedLoginCount >= LOCK_AFTER_ATTEMPTS ? { lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : {}),
        },
      });
    }
    throw new AppError('INVALID_CREDENTIALS', 'Invalid username or password', 401);
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } }),
    prisma.loginAttempt.create({ data: { username: normalizedUsername, success: true, ...(metadata.ipAddress ? { ipAddress: metadata.ipAddress } : {}) } }),
  ]);
  return issueTokens(user.id, metadata);
}

export async function rotateRefreshToken(token: string, metadata: { ipAddress?: string; userAgent?: string }): Promise<AuthTokens> {
  const tokenHash = hashToken(token);
  const session = await prisma.refreshSession.findUnique({ where: { tokenHash } });
  if (!session || session.expiresAt <= new Date()) throw new AppError('AUTHENTICATION_REQUIRED', 'Refresh session expired', 401);
  if (session.revokedAt) {
    await prisma.refreshSession.updateMany({ where: { familyId: session.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    throw new AppError('AUTHENTICATION_REQUIRED', 'Refresh token reuse detected; session family revoked', 401);
  }

  const nextTokens = await issueTokens(session.userId, metadata, session.familyId);
  const replacement = await prisma.refreshSession.findUniqueOrThrow({ where: { tokenHash: hashToken(nextTokens.refreshToken) } });
  await prisma.refreshSession.update({ where: { id: session.id }, data: { revokedAt: new Date(), replacedById: replacement.id } });
  return nextTokens;
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await prisma.refreshSession.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.$transaction([
    prisma.refreshSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.user.update({ where: { id: userId }, data: { version: { increment: 1 } } }),
  ]);
}

export async function changePassword(
  actor: AuthenticatedUser,
  currentPassword: string,
  newPassword: string,
  metadata: { requestId: string; ipAddress?: string },
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { passwordHash: true } });
  if (!user || !await argon2.verify(user.passwordHash, currentPassword)) {
    throw new AppError('INVALID_CREDENTIALS', 'Current password is incorrect', 401);
  }
  if (await argon2.verify(user.passwordHash, newPassword)) throw conflict('New password must be different from the current password');
  const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id: actor.id },
      data: { passwordHash, passwordChangedAt: new Date(), version: { increment: 1 } },
    });
    await transaction.refreshSession.updateMany({ where: { userId: actor.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await writeAudit({
      actor,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: actor.id,
      newValue: { sessionsRevoked: true },
      ...(metadata.ipAddress ? { ipAddress: metadata.ipAddress } : {}),
      requestId: metadata.requestId,
    }, transaction);
  });
}

export async function verifyAccessToken(token: string): Promise<AuthenticatedUser> {
  try {
    const { payload } = await jwtVerify(token, jwtKey, { issuer: 'portex', audience: 'portex-web' });
    if (!payload.sub) throw new Error('Missing subject');
    const principal = await buildPrincipal(payload.sub);
    if (principal.sessionVersion !== payload.sessionVersion) throw new Error('Session version mismatch');
    return principal;
  } catch (error) {
    throw new AppError('AUTHENTICATION_REQUIRED', 'Access token is invalid or expired', 401, undefined, error);
  }
}
