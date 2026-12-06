import type { ContainerCategory, ContainerOperationalStatus } from '@prisma/client';
import { AppError } from '../../common/errors.ts';

const lifecycleByCategory: Readonly<Record<ContainerCategory, readonly ContainerOperationalStatus[]>> = {
  IMPORT: ['EXPECTED', 'ARRIVED', 'DISCHARGED', 'IN_YARD', 'RELEASED', 'GATE_OUT'],
  EXPORT: ['BOOKED', 'GATE_IN', 'IN_YARD', 'READY_TO_LOAD', 'LOADED', 'DEPARTED'],
  TRANSSHIPMENT: ['EXPECTED', 'ARRIVED', 'DISCHARGED', 'IN_YARD', 'READY_TO_LOAD', 'LOADED', 'DEPARTED'],
  EMPTY: ['BOOKED', 'GATE_IN', 'IN_YARD', 'READY_TO_LOAD', 'LOADED', 'DEPARTED'],
};

export function allowedNextStatuses(category: ContainerCategory, current: ContainerOperationalStatus): readonly ContainerOperationalStatus[] {
  const lifecycle = lifecycleByCategory[category];
  const index = lifecycle.indexOf(current);
  if (index < 0 || index === lifecycle.length - 1) return [];
  const next = lifecycle[index + 1];
  return next ? [next] : [];
}

export function assertContainerTransition(
  category: ContainerCategory,
  current: ContainerOperationalStatus,
  next: ContainerOperationalStatus,
): void {
  if (!allowedNextStatuses(category, current).includes(next)) {
    throw new AppError(
      'INVALID_TRANSITION',
      `Cannot transition ${category} container from ${current} to ${next}`,
      409,
      { allowed: allowedNextStatuses(category, current) },
    );
  }
}

export function initialStatusForCategory(category: ContainerCategory): ContainerOperationalStatus {
  return lifecycleByCategory[category][0] ?? 'EXPECTED';
}
