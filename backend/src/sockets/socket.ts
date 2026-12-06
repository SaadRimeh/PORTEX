import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import { env } from '../config/env.ts';
import { verifyAccessToken } from '../modules/auth/auth.service.ts';

export async function createSocketServer(httpServer: HttpServer): Promise<{ io: Server; close: () => Promise<void> }> {
  const io = new Server(httpServer, { cors: { origin: env.FRONTEND_ORIGIN, credentials: true }, transports: ['websocket', 'polling'] });
  const publisher = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });
  const subscriber = publisher.duplicate();
  publisher.on('error', () => undefined);
  subscriber.on('error', () => undefined);
  try {
    await Promise.all([publisher.connect(), subscriber.connect()]);
    io.adapter(createAdapter(publisher, subscriber));
  } catch {
    publisher.disconnect(); subscriber.disconnect();
  }
  io.use(async (socket, next) => {
    try {
      const token = typeof socket.handshake.auth.token === 'string' ? socket.handshake.auth.token : '';
      socket.data.auth = await verifyAccessToken(token);
      next();
    } catch (error) { next(error instanceof Error ? error : new Error('Unauthorized')); }
  });
  io.on('connection', (socket) => {
    const auth = socket.data.auth as { id: string; roles: string[]; organizationIds: string[] };
    socket.join(`user:${auth.id}`);
    for (const role of auth.roles) socket.join(`role:${role}`);
    for (const organizationId of auth.organizationIds) socket.join(`organization:${organizationId}`);
  });
  return { io, close: async () => { await new Promise<void>((resolve) => io.close(() => resolve())); publisher.disconnect(); subscriber.disconnect(); } };
}
