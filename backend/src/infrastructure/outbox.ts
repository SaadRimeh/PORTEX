import type { Server } from 'socket.io';
import { prisma } from './database.ts';

const staffRooms = ['admin', 'operations', 'yard', 'gate', 'planner', 'finance', 'auditor', 'maintenance', 'customs'].map((role) => `role:${role}`);

export function authorizedOutboxRooms(organizationId: string | null): string[] {
  return organizationId ? [...staffRooms, `organization:${organizationId}`] : [...staffRooms];
}

export function startOutboxDispatcher(io: Server): () => void {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    void (async () => {
      const events = await prisma.outboxEvent.findMany({ where: { processedAt: null }, orderBy: { occurredAt: 'asc' }, take: 100 });
      for (const event of events) {
        try {
          const rooms = authorizedOutboxRooms(event.organizationId);
          io.to(rooms).emit(event.eventType, { eventId: event.id, ...event.payload as object });
          await prisma.outboxEvent.update({ where: { id: event.id }, data: { processedAt: new Date(), attempts: { increment: 1 } } });
        } catch (error) {
          await prisma.outboxEvent.update({ where: { id: event.id }, data: { attempts: { increment: 1 }, lastError: error instanceof Error ? error.message.slice(0, 500) : 'Unknown error' } });
        }
      }
    })().finally(() => { running = false; });
  }, 1000);
  timer.unref();
  return () => clearInterval(timer);
}
