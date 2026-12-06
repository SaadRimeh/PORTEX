import argon2 from 'argon2';
import type { AuthenticatedUser } from '../auth/auth.types.ts';
import { conflict, notFound } from '../../common/errors.ts';
import { writeAudit } from '../../common/audit.ts';
import { prisma } from '../../infrastructure/database.ts';

const publicUserSelect = {
  id: true,
  username: true,
  displayName: true,
  active: true,
  failedLoginCount: true,
  lockedUntil: true,
  passwordChangedAt: true,
  createdAt: true,
  updatedAt: true,
  roles: { select: { role: { select: { code: true, name: true } } } },
  memberships: { select: { organization: { select: { code: true, name: true } } } },
} as const;

interface AdministrativeContext {
  actor: AuthenticatedUser;
  requestId: string;
  ipAddress?: string;
}

export async function listUsers() {
  return prisma.user.findMany({
    where: { deletedAt: null },
    select: publicUserSelect,
    orderBy: { username: 'asc' },
  });
}

export async function setUserActive(userId: string, active: boolean, context: AdministrativeContext) {
  if (userId === context.actor.id && !active) throw conflict('You cannot deactivate your own account');
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true, active: true, username: true } });
    if (!existing) throw notFound('User');
    if (existing.active === active) return transaction.user.findUniqueOrThrow({ where: { id: userId }, select: publicUserSelect });

    const updated = await transaction.user.update({
      where: { id: userId },
      data: {
        active,
        failedLoginCount: 0,
        lockedUntil: null,
        version: { increment: 1 },
      },
      select: publicUserSelect,
    });
    await transaction.refreshSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await writeAudit({
      actor: context.actor,
      action: active ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: userId,
      previousValue: { active: existing.active, username: existing.username },
      newValue: { active, username: existing.username },
      ...(context.ipAddress ? { ipAddress: context.ipAddress } : {}),
      requestId: context.requestId,
    }, transaction);
    return updated;
  });
}

export async function resetUserPassword(userId: string, newPassword: string, context: AdministrativeContext) {
  const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true, username: true } });
    if (!existing) throw notFound('User');
    const updated = await transaction.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        failedLoginCount: 0,
        lockedUntil: null,
        version: { increment: 1 },
      },
      select: publicUserSelect,
    });
    await transaction.refreshSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await writeAudit({
      actor: context.actor,
      action: 'USER_PASSWORD_RESET',
      entityType: 'User',
      entityId: userId,
      newValue: { username: existing.username, sessionsRevoked: true },
      ...(context.ipAddress ? { ipAddress: context.ipAddress } : {}),
      requestId: context.requestId,
    }, transaction);
    return updated;
  });
}
