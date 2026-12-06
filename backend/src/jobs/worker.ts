import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import closeWithGrace from 'close-with-grace';
import { env } from '../config/env.ts';
import { prisma } from '../infrastructure/database.ts';

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
const worker = new Worker('portex-jobs', async (job) => {
  if (job.name === 'maintenance-due') {
    const due = await prisma.maintenanceWorkOrder.findMany({ where: { status: { in: ['PENDING', 'ASSIGNED'] }, plannedAt: { lte: new Date() } }, take: 100 });
    return { due: due.length };
  }
  if (job.name === 'notification-cleanup') {
    const threshold = new Date(Date.now() - 180 * 86_400_000);
    return prisma.notification.deleteMany({ where: { readAt: { lt: threshold } } });
  }
  throw new Error(`Unsupported job ${job.name}`);
}, { connection, concurrency: 5 });

closeWithGrace({ delay: 10_000 }, async () => { await worker.close(); await connection.quit(); await prisma.$disconnect(); });
