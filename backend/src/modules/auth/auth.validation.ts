import { z } from 'zod';
import { strongPasswordSchema } from '../../common/password.ts';

export const loginSchema = z.object({
  username: z.string().trim().min(3).max(64),
  password: z.string().min(8).max(256),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(256),
  newPassword: strongPasswordSchema,
});
