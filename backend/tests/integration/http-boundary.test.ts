import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.ts';

describe('HTTP boundary', () => {
  const app = createApp();
  it('returns a public liveness response without infrastructure access', async () => { const response = await request(app).get('/health/live'); expect(response.status).toBe(200); expect(response.body.status).toBe('ok'); expect(response.headers['x-content-type-options']).toBe('nosniff'); });
  it('requires a bearer token for protected APIs', async () => { const response = await request(app).get('/api/v1/containers'); expect(response.status).toBe(401); expect(response.body.error.code).toBe('AUTHENTICATION_REQUIRED'); expect(response.body.error.requestId).toBeTruthy(); });
  it('returns a consistent not-found envelope', async () => { const response = await request(app).get('/not-a-route'); expect(response.status).toBe(404); expect(response.body.error.code).toBe('NOT_FOUND'); });
});
