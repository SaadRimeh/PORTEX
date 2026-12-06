import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../../common/http.ts';
import { prisma } from '../../infrastructure/database.ts';
import { notFound } from '../../common/errors.ts';

const params = z.object({ id: z.string().cuid() });
export const notificationRouter = Router();
notificationRouter.get('/', asyncHandler(async (request, response) => response.json({ data: await prisma.notification.findMany({ where: { userId: request.auth!.id }, take: 100, orderBy: { createdAt: 'desc' } }) })));
notificationRouter.post('/:id/read', validate(params, 'params'), asyncHandler(async (request, response) => {
  const notification = await prisma.notification.findFirst({ where: { id: request.params.id as string, userId: request.auth!.id } });
  if (!notification) throw notFound('Notification');
  response.json({ data: await prisma.notification.update({ where: { id: notification.id }, data: { readAt: notification.readAt ?? new Date() } }) });
}));
