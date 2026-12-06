import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../infrastructure/database.ts';
import type { AuthenticatedUser } from '../modules/auth/auth.types.ts';

type TransactionClient = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;

export interface AuditInput {
  actor?: AuthenticatedUser;
  action: string;
  entityType: string;
  entityId?: string;
  previousValue?: Prisma.InputJsonValue;
  newValue?: Prisma.InputJsonValue;
  result?: string;
  reason?: string;
  ipAddress?: string;
  requestId: string;
}

export async function writeAudit(input: AuditInput, client: TransactionClient = prisma): Promise<void> {
  await client.auditLog.create({
    data: {
      ...(input.actor ? { userId: input.actor.id, usernameSnapshot: input.actor.username, rolesSnapshot: input.actor.roles } : {}),
      action: input.action,
      entityType: input.entityType,
      ...(input.entityId ? { entityId: input.entityId } : {}),
      ...(input.previousValue !== undefined ? { previousValue: input.previousValue } : {}),
      ...(input.newValue !== undefined ? { newValue: input.newValue } : {}),
      result: input.result ?? 'SUCCESS',
      ...(input.reason ? { reason: input.reason } : {}),
      ...(input.ipAddress ? { ipAddress: input.ipAddress } : {}),
      requestId: input.requestId,
    },
  });
}
