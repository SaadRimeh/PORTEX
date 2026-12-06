import { describe, expect, it } from 'vitest';
import { parseEnvironment } from '../../src/config/env.ts';

describe('environment configuration', () => {
  it('provides safe local development defaults', () => {
    const result = parseEnvironment({});
    expect(result.APP_RUNTIME).toBe('development');
    expect(result.COOKIE_SECURE).toBe(false);
  });

  it('fails closed when production infrastructure settings are missing', () => {
    expect(() => parseEnvironment({ APP_RUNTIME: 'production' })).toThrow(/missing DATABASE_URL, REDIS_URL, FRONTEND_ORIGIN, JWT_ACCESS_SECRET/);
  });

  it('rejects placeholder production secrets', () => {
    expect(() => parseEnvironment({
      APP_RUNTIME: 'production',
      DATABASE_URL: 'postgresql://portex:secret@postgres:5432/portex',
      REDIS_URL: 'redis://redis:6379',
      FRONTEND_ORIGIN: 'https://portex.example.test',
      JWT_ACCESS_SECRET: 'CHANGE_ME_TO_AT_LEAST_32_RANDOM_CHARACTERS',
    })).toThrow(/placeholder/);
  });
});
