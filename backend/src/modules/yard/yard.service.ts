import type { ContainerVisit, YardBlock, YardSlot } from '@prisma/client';
import { prisma } from '../../infrastructure/database.ts';

type Candidate = YardSlot & { block: YardBlock };

export interface SlotRecommendation {
  slotId: string;
  code: string;
  score: number;
  reasons: string[];
}

function scoreSlot(visit: ContainerVisit, slot: Candidate): SlotRecommendation {
  let score = 1000 - slot.block.distanceToGate;
  const reasons = [`${slot.code} supports ${slot.lengthFeet} ft equipment`];
  if (visit.reeferRequired && slot.reeferPlug) { score += 250; reasons.push('reefer power available'); }
  if (visit.hazardousClass && slot.hazardousAllowed) { score += 250; reasons.push('hazardous cargo permitted'); }
  if (slot.tier === 1) { score += 30; reasons.push('ground tier reduces rehandles'); }
  if (slot.block.category === visit.category) { score += 100; reasons.push(`block is designated for ${visit.category.toLowerCase()}`); }
  return { slotId: slot.id, code: slot.code, score, reasons };
}

export async function recommendSlots(containerVisitId: string): Promise<SlotRecommendation[]> {
  const visit = await prisma.containerVisit.findUniqueOrThrow({ where: { id: containerVisitId }, include: { container: true } });
  const slots = await prisma.yardSlot.findMany({
    where: {
      enabled: true,
      reserved: false,
      occupancy: null,
      lengthFeet: { gte: visit.container.sizeFeet },
      block: { restricted: false, ...(visit.reeferRequired ? { reeferPower: true } : {}), ...(visit.hazardousClass ? { hazardous: true } : {}) },
      ...(visit.reeferRequired ? { reeferPlug: true } : {}),
      ...(visit.hazardousClass ? { hazardousAllowed: true } : {}),
    },
    include: { block: true },
    take: 200,
  });
  const blockIds = [...new Set(slots.map((slot) => slot.blockId))];
  const occupied = await prisma.yardSlot.findMany({ where: { blockId: { in: blockIds }, occupancy: { isNot: null } }, select: { blockId: true, bay: true, row: true, tier: true } });
  const occupiedPositions = new Set(occupied.map((slot) => `${slot.blockId}:${slot.bay}:${slot.row}:${slot.tier}`));
  const supported = slots.filter((slot) => slot.tier === 1 || Array.from({ length: slot.tier - 1 }, (_, index) => index + 1).every((tier) => occupiedPositions.has(`${slot.blockId}:${slot.bay}:${slot.row}:${tier}`)));
  return supported.map((slot) => scoreSlot(visit, slot)).sort((a, b) => b.score - a.score || a.code.localeCompare(b.code)).slice(0, 10);
}
