import { z } from 'zod';
import { strongPasswordSchema } from '../../common/password.ts';

export const userIdParamsSchema = z.object({ userId: z.string().min(1).max(64) });
export const userStatusSchema = z.object({ active: z.boolean() });
export const resetPasswordSchema = z.object({ newPassword: strongPasswordSchema });
