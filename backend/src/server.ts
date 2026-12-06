import { createServer } from 'node:http';
import closeWithGrace from 'close-with-grace';
import { createApp } from './app.ts';
import { env } from './config/env.ts';
import { prisma } from './infrastructure/database.ts';
import { createSocketServer } from './sockets/socket.ts';
import { startOutboxDispatcher } from './infrastructure/outbox.ts';

const app = createApp();
const httpServer = createServer(app);
const socket = await createSocketServer(httpServer);
const stopOutbox = startOutboxDispatcher(socket.io);

await new Promise<void>((resolve) => httpServer.listen(env.APP_PORT, '0.0.0.0', resolve));
console.log(JSON.stringify({ level: 'info', message: 'PORTEX backend listening', port: env.APP_PORT }));

closeWithGrace({ delay: 10_000 }, async ({ signal, err }) => {
  if (err) console.error(err);
  console.log(JSON.stringify({ level: 'info', message: 'Shutting down', signal }));
  stopOutbox();
  await socket.close();
  await new Promise<void>((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
});
