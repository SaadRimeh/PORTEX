import { describe, expect, it } from 'vitest';
import { strongPasswordSchema } from '../../src/common/password.ts';

describe('password policy', () => {
  it('requires length, mixed case, a number and a symbol', () => {
    expect(strongPasswordSchema.safeParse('PortexSecure2026!').success).toBe(true);
    expect(strongPasswordSchema.safeParse('short1!A').success).toBe(false);
    expect(strongPasswordSchema.safeParse('portexsecure2026!').success).toBe(false);
    expect(strongPasswordSchema.safeParse('PORTEXSECURE2026!').success).toBe(false);
    expect(strongPasswordSchema.safeParse('PortexSecureTest!').success).toBe(false);
    expect(strongPasswordSchema.safeParse('PortexSecure2026').success).toBe(false);
  });
});
