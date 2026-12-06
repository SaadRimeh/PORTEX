import { Router } from 'express';
import { asyncHandler, validate } from '../../common/http.ts';
import { requirePermission } from '../../middlewares/authorize.ts';
import { listUsers, resetUserPassword, setUserActive } from './user.service.ts';
import { resetPasswordSchema, userIdParamsSchema, userStatusSchema } from './user.validation.ts';

export const userRouter = Router();

userRouter.use(requirePermission('user.manage'));

userRouter.get('/', asyncHandler(async (_request, response) => {
  response.json({ data: await listUsers() });
}));

userRouter.patch('/:userId/status', validate(userIdParamsSchema, 'params'), validate(userStatusSchema), asyncHandler(async (request, response) => {
  const user = await setUserActive(String(request.params.userId), request.body.active, {
    actor: request.auth!,
    requestId: request.requestId,
    ...(request.ip ? { ipAddress: request.ip } : {}),
  });
  response.json({ data: user });
}));

userRouter.post('/:userId/reset-password', validate(userIdParamsSchema, 'params'), validate(resetPasswordSchema), asyncHandler(async (request, response) => {
  const user = await resetUserPassword(String(request.params.userId), request.body.newPassword, {
    actor: request.auth!,
    requestId: request.requestId,
    ...(request.ip ? { ipAddress: request.ip } : {}),
  });
  response.json({ data: user });
}));
