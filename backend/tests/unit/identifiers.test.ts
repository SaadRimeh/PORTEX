import { describe, expect, it } from 'vitest';
import { calculateIso6346CheckDigit, isValidImoNumber, isValidIso6346, normalizeContainerNumber } from '../../src/common/identifiers.ts';

describe('ISO 6346', () => {
  it('accepts a known valid container number', () => expect(isValidIso6346('BICU 123456-5')).toBe(true));
  it('rejects a wrong check digit and invalid category identifier', () => { expect(isValidIso6346('BICU1234564')).toBe(false); expect(isValidIso6346('BICA1234565')).toBe(false); });
  it('normalizes display separators', () => expect(normalizeContainerNumber('bicu 123456-5')).toBe('BICU1234565'));
  it('calculates the check digit', () => expect(calculateIso6346CheckDigit('BICU123456')).toBe(5));
});

describe('IMO number', () => {
  it('accepts a known valid check digit', () => expect(isValidImoNumber('IMO 9074729')).toBe(true));
  it('rejects malformed and wrong check digits', () => { expect(isValidImoNumber('9074728')).toBe(false); expect(isValidImoNumber('IMO123')).toBe(false); });
});
