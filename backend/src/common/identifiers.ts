const letterValues: Readonly<Record<string, number>> = {
  A: 10, B: 12, C: 13, D: 14, E: 15, F: 16, G: 17, H: 18, I: 19, J: 20,
  K: 21, L: 23, M: 24, N: 25, O: 26, P: 27, Q: 28, R: 29, S: 30, T: 31,
  U: 32, V: 34, W: 35, X: 36, Y: 37, Z: 38,
};

export function normalizeContainerNumber(value: string): string {
  return value.toUpperCase().replace(/[\s-]/g, '');
}

export function calculateIso6346CheckDigit(firstTen: string): number {
  const normalized = normalizeContainerNumber(firstTen);
  if (!/^[A-Z]{4}\d{6}$/.test(normalized)) throw new Error('Container number body must contain four letters and six digits');
  const sum = [...normalized].reduce((total, character, index) => {
    const numeric = /\d/.test(character) ? Number(character) : letterValues[character];
    if (numeric === undefined) throw new Error('Unsupported container number character');
    return total + numeric * (2 ** index);
  }, 0);
  const remainder = sum % 11;
  return remainder === 10 ? 0 : remainder;
}

export function isValidIso6346(value: string): boolean {
  const normalized = normalizeContainerNumber(value);
  if (!/^[A-Z]{3}[UJZ]\d{7}$/.test(normalized)) return false;
  return calculateIso6346CheckDigit(normalized.slice(0, 10)) === Number(normalized[10]);
}

export function isValidImoNumber(value: string): boolean {
  const normalized = value.toUpperCase().replace(/^IMO\s*/, '').replace(/\s/g, '');
  if (!/^\d{7}$/.test(normalized)) return false;
  const digits = [...normalized].map(Number);
  const expected = digits.slice(0, 6).reduce((sum, digit, index) => sum + digit * (7 - index), 0) % 10;
  return expected === digits[6];
}
