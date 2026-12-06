import { Prisma, type ContainerOperationalStatus } from '@prisma/client';
import { prisma } from '../../infrastructure/database.ts';
import { conflict, notFound, AppError } from '../../common/errors.ts';
import { parsePagination } from '../../common/http.ts';
import { assertContainerTransition, initialStatusForCategory } from './lifecycle.ts';
import type { AuthenticatedUser } from '../auth/auth.types.ts';
import { writeAudit } from '../../common/audit.ts';

export interface CreateContainerInput {
  number: string; isoSizeType: string; sizeFeet: 20 | 40 | 45; heightCode: string; equipmentType: string;
  category: 'IMPORT' | 'EXPORT' | 'TRANSSHIPMENT' | 'EMPTY'; ownerOrganizationId?: string; shippingLineId?: string;
  vesselVisitId?: string; billOfLading?: string; bookingNumber?: string; sealNumber?: string; grossWeightKg?: number;
  cargoDescription?: string; origin?: string; destination?: string; reeferRequired: boolean; requiredTemperature?: number;
  hazardousClass?: string; outOfGauge: boolean;
}

export async function listContainers(query: Record<string, unknown>, organizationIds?: string[]) {
  const { page, pageSize, skip } = parsePagination(query);
  const search = typeof query.search === 'string' ? query.search.trim() : undefined;
  const where: Prisma.ContainerVisitWhereInput = {
    ...(organizationIds ? { container: { ownerOrganizationId: { in: organizationIds } } } : {}),
    ...(query.category ? { category: String(query.category) as never } : {}),
    ...(query.status ? { operationalStatus: String(query.status) as never } : {}),
    ...(search ? { OR: [
      { container: { number: { contains: search.toUpperCase(), mode: 'insensitive' } } },
      { billOfLading: { contains: search, mode: 'insensitive' } },
      { bookingNumber: { contains: search, mode: 'insensitive' } },
    ] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.containerVisit.findMany({
      where, skip, take: pageSize, orderBy: { updatedAt: 'desc' },
      include: { container: { include: { ownerOrganization: true, shippingLine: true } }, occupancy: { include: { yardSlot: true } }, holds: { where: { status: 'ACTIVE' } } },
    }),
    prisma.containerVisit.count({ where }),
  ]);
  return { items, meta: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) } };
}

export async function getContainerVisit(id: string, organizationIds?: string[]) {
  const visit = await prisma.containerVisit.findFirst({
    where: { id, ...(organizationIds ? { container: { ownerOrganizationId: { in: organizationIds } } } : {}) },
    include: {
      container: { include: { ownerOrganization: true, shippingLine: true } },
      vesselVisit: { include: { vessel: true } }, statuses: { orderBy: { createdAt: 'desc' } },
      movements: { orderBy: { createdAt: 'desc' }, include: { fromSlot: true, toSlot: true } },
      holds: { orderBy: { createdAt: 'desc' } }, occupancy: { include: { yardSlot: { include: { block: true } } } },
      customsDeclaration: true, workOrders: true,
    },
  });
  if (!visit) throw notFound('Container visit');
  return visit;
}

export async function createContainer(input: CreateContainerInput, actor: AuthenticatedUser, requestId: string) {
  if (actor.roles.includes('agent') && (!input.ownerOrganizationId || !actor.organizationIds.includes(input.ownerOrganizationId))) {
    throw new AppError('FORBIDDEN', 'Shipping agents can create records only for their organization', 403);
  }
  try {
    return await prisma.$transaction(async (transaction) => {
      const container = await transaction.container.upsert({
        where: { number: input.number },
        create: {
          number: input.number, isoSizeType: input.isoSizeType, sizeFeet: input.sizeFeet, heightCode: input.heightCode,
          equipmentType: input.equipmentType, ...(input.ownerOrganizationId ? { ownerOrganizationId: input.ownerOrganizationId } : {}),
          ...(input.shippingLineId ? { shippingLineId: input.shippingLineId } : {}),
        },
        update: {},
      });
      const active = await transaction.containerVisit.findFirst({ where: { containerId: container.id, operationalStatus: { notIn: ['GATE_OUT', 'DEPARTED'] } } });
      if (active) throw conflict('Container already has an active visit');
      const status = initialStatusForCategory(input.category);
      const visit = await transaction.containerVisit.create({
        data: {
          containerId: container.id, category: input.category, operationalStatus: status,
          ...(input.vesselVisitId ? { vesselVisitId: input.vesselVisitId } : {}),
          ...(input.billOfLading ? { billOfLading: input.billOfLading } : {}), ...(input.bookingNumber ? { bookingNumber: input.bookingNumber } : {}),
          ...(input.sealNumber ? { sealNumber: input.sealNumber } : {}), ...(input.grossWeightKg ? { grossWeightKg: input.grossWeightKg } : {}),
          ...(input.cargoDescription ? { cargoDescription: input.cargoDescription } : {}), ...(input.origin ? { origin: input.origin } : {}),
          ...(input.destination ? { destination: input.destination } : {}), reeferRequired: input.reeferRequired,
          ...(input.requiredTemperature !== undefined ? { requiredTemperature: input.requiredTemperature } : {}),
          ...(input.hazardousClass ? { hazardousClass: input.hazardousClass } : {}), outOfGauge: input.outOfGauge,
          statuses: { create: { newStatus: status, operation: 'CREATE_VISIT', changedById: actor.id, correlationId: requestId } },
        },
        include: { container: true },
      });
      await transaction.outboxEvent.create({ data: { aggregateType: 'ContainerVisit', aggregateId: visit.id, eventType: 'container.created', organizationId: container.ownerOrganizationId, payload: { id: visit.id, number: container.number, status } } });
      await writeAudit({ actor, action: 'container.create', entityType: 'ContainerVisit', entityId: visit.id, newValue: { number: container.number, category: input.category, status }, requestId }, transaction);
      return visit;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw conflict('Container number or visit conflicts with an existing record');
    throw error;
  }
}

export async function transitionContainer(id: string, nextStatus: ContainerOperationalStatus, reason: string | undefined, actor: AuthenticatedUser, requestId: string) {
  if (nextStatus === 'GATE_IN' || nextStatus === 'GATE_OUT') {
    throw new AppError('BUSINESS_RULE_VIOLATION', 'Gate state changes must use the atomic gate operation', 422);
  }
  return prisma.$transaction(async (transaction) => {
    const rows = await transaction.$queryRaw<Array<{ id: string }>>`SELECT id FROM "ContainerVisit" WHERE id = ${id} FOR UPDATE`;
    if (!rows[0]) throw notFound('Container visit');
    const visit = await transaction.containerVisit.findUniqueOrThrow({ where: { id }, include: { holds: { where: { status: 'ACTIVE' } }, container: { select: { ownerOrganizationId: true } } } });
    assertContainerTransition(visit.category, visit.operationalStatus, nextStatus);
    if (nextStatus === 'RELEASED' && visit.holds.length > 0) throw conflict('Active holds prevent release');
    if (nextStatus === 'RELEASED' && visit.customsStatus !== 'APPROVED') throw conflict('Customs approval is required');
    if (nextStatus === 'RELEASED' && visit.paymentStatus !== 'CLEARED') throw conflict('Financial clearance is required');
    const updated = await transaction.containerVisit.update({
      where: { id },
      data: {
        operationalStatus: nextStatus, version: { increment: 1 },
        ...(nextStatus === 'RELEASED' ? { releasedAt: new Date() } : {}),
        ...(nextStatus === 'DEPARTED' ? { departedAt: new Date() } : {}),
      },
    });
    await transaction.containerStatusHistory.create({ data: { containerVisitId: id, previousStatus: visit.operationalStatus, newStatus: nextStatus, operation: 'TRANSITION', ...(reason ? { reason } : {}), changedById: actor.id, correlationId: requestId } });
    await transaction.outboxEvent.create({ data: { aggregateType: 'ContainerVisit', aggregateId: id, eventType: 'container.updated', organizationId: visit.container.ownerOrganizationId, payload: { id, previousStatus: visit.operationalStatus, status: nextStatus } } });
    await writeAudit({ actor, action: 'container.transition', entityType: 'ContainerVisit', entityId: id, previousValue: { status: visit.operationalStatus }, newValue: { status: nextStatus }, ...(reason ? { reason } : {}), requestId }, transaction);
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function assignOrRelocateSlot(id: string, slotId: string, reason: string, actor: AuthenticatedUser, requestId: string) {
  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT id FROM "ContainerVisit" WHERE id = ${id} FOR UPDATE`;
    const initialVisit = await transaction.containerVisit.findUnique({ where: { id }, include: { occupancy: { include: { yardSlot: true } } } });
    const initialSlot = await transaction.yardSlot.findUnique({ where: { id: slotId } });
    if (!initialVisit) throw notFound('Container visit');
    if (!initialSlot) throw notFound('Yard slot');
    const stackKeys = [
      { blockId: initialSlot.blockId, bay: initialSlot.bay, row: initialSlot.row },
      ...(initialVisit.occupancy ? [{ blockId: initialVisit.occupancy.yardSlot.blockId, bay: initialVisit.occupancy.yardSlot.bay, row: initialVisit.occupancy.yardSlot.row }] : []),
    ].filter((stack, index, all) => all.findIndex((candidate) => candidate.blockId === stack.blockId && candidate.bay === stack.bay && candidate.row === stack.row) === index)
      .sort((left, right) => `${left.blockId}:${left.bay}:${left.row}`.localeCompare(`${right.blockId}:${right.bay}:${right.row}`));
    for (const stack of stackKeys) {
      await transaction.$queryRaw`SELECT id FROM "YardSlot" WHERE "blockId" = ${stack.blockId} AND "bay" = ${stack.bay} AND "row" = ${stack.row} ORDER BY "tier" FOR UPDATE`;
    }
    const visit = await transaction.containerVisit.findUnique({ where: { id }, include: { container: true, occupancy: { include: { yardSlot: true } } } });
    const slot = await transaction.yardSlot.findUnique({ where: { id: slotId }, include: { block: true, occupancy: true } });
    if (!visit) throw notFound('Container visit');
    if (!slot) throw notFound('Yard slot');
    if (!slot.enabled || slot.reserved || slot.block.restricted || slot.occupancy) throw conflict('Yard slot is unavailable');
    if (slot.tier > slot.block.maxTier) throw conflict('Yard slot exceeds the configured block stack height');
    if (slot.lengthFeet < visit.container.sizeFeet) throw conflict('Yard slot does not support the container length');
    if (visit.reeferRequired && (!slot.reeferPlug || !slot.block.reeferPower)) throw conflict('Reefer container requires powered slot');
    if (visit.hazardousClass && (!slot.hazardousAllowed || !slot.block.hazardous)) throw conflict('Hazardous container requires a designated slot');
    if (visit.grossWeightKg && visit.grossWeightKg.greaterThan(slot.maxWeightKg)) throw conflict('Container exceeds slot weight rating');
    if (slot.tier > 1) {
      const lowerSlots = await transaction.yardSlot.findMany({ where: { blockId: slot.blockId, bay: slot.bay, row: slot.row, tier: { lt: slot.tier } }, include: { occupancy: true } });
      if (lowerSlots.length !== slot.tier - 1 || lowerSlots.some((lower) => !lower.occupancy)) throw conflict('Upper-tier placement requires every lower tier to be occupied');
    }
    const previousSlot = visit.occupancy?.yardSlot;
    if (previousSlot) {
      if (previousSlot.blockId === slot.blockId && previousSlot.bay === slot.bay && previousSlot.row === slot.row) throw conflict('Relocation within the same stack is not supported');
      const blocker = await transaction.yardSlot.findFirst({ where: { blockId: previousSlot.blockId, bay: previousSlot.bay, row: previousSlot.row, tier: { gt: previousSlot.tier }, occupancy: { isNot: null } } });
      if (blocker) throw conflict('Container is blocked by an occupied upper tier');
    }
    const previousSlotId = visit.occupancy?.yardSlotId;
    if (previousSlotId) {
      if (!['IN_YARD', 'READY_TO_LOAD'].includes(visit.operationalStatus)) throw conflict('Only yarded containers can be relocated');
    } else {
      assertContainerTransition(visit.category, visit.operationalStatus, 'IN_YARD');
    }
    if (visit.occupancy) await transaction.yardOccupancy.delete({ where: { id: visit.occupancy.id } });
    await transaction.yardOccupancy.create({ data: { yardSlotId: slotId, containerVisitId: id } });
    if (!previousSlotId) {
      await transaction.containerVisit.update({ where: { id }, data: { operationalStatus: 'IN_YARD', storageStartedAt: new Date(), version: { increment: 1 } } });
      await transaction.containerStatusHistory.create({ data: { containerVisitId: id, previousStatus: visit.operationalStatus, newStatus: 'IN_YARD', operation: 'YARD_PLACEMENT', reason, changedById: actor.id, correlationId: requestId } });
    }
    const movement = await transaction.containerMovement.create({ data: { containerVisitId: id, ...(previousSlotId ? { fromSlotId: previousSlotId } : {}), toSlotId: slotId, type: previousSlotId ? 'RELOCATION' : 'PLACEMENT', reason, confirmedById: actor.id, correlationId: requestId } });
    await transaction.outboxEvent.create({ data: { aggregateType: 'ContainerVisit', aggregateId: id, eventType: 'container.moved', organizationId: visit.container.ownerOrganizationId, payload: { id, fromSlotId: previousSlotId ?? null, toSlotId: slotId, slotCode: slot.code } } });
    await writeAudit({ actor, action: previousSlotId ? 'yard.relocate' : 'yard.assign', entityType: 'ContainerVisit', entityId: id, previousValue: { slotId: previousSlotId ?? null }, newValue: { slotId, slotCode: slot.code }, reason, requestId }, transaction);
    return movement;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
