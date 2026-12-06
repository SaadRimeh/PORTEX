import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/common/errors.ts';
import { allowedNextStatuses, assertContainerTransition, initialStatusForCategory } from '../../src/modules/containers/lifecycle.ts';

describe('container lifecycle', () => {
  it('uses category-specific initial states', () => { expect(initialStatusForCategory('IMPORT')).toBe('EXPECTED'); expect(initialStatusForCategory('EXPORT')).toBe('BOOKED'); });
  it('allows only the next import transition', () => { expect(allowedNextStatuses('IMPORT', 'DISCHARGED')).toEqual(['IN_YARD']); expect(() => assertContainerTransition('IMPORT', 'DISCHARGED', 'IN_YARD')).not.toThrow(); });
  it('rejects skipped or cross-flow transitions', () => { expect(() => assertContainerTransition('IMPORT', 'EXPECTED', 'GATE_OUT')).toThrow(AppError); expect(() => assertContainerTransition('EXPORT', 'BOOKED', 'ARRIVED')).toThrow(/Cannot transition/); });
  it('does not transition final states', () => expect(allowedNextStatuses('TRANSSHIPMENT', 'DEPARTED')).toEqual([]));
});
