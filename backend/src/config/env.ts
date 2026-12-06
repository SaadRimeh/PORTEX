import { z } from 'zod';

const environmentSchema = z.object({
  APP_RUNTIME: z.enum(['development', 'test', 'production']).default('development'),
  APP_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  TERMINAL_TIMEZONE: z.string().default('UTC'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LOG_PRETTY: z.string().default('false').transform((value) => value === 'true'),
  DATABASE_URL: z.string().min(1).default('postgresql://portex:portex@localhost:5432/portex?schema=public'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32).default('local-development-secret-change-me-123456789'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  COOKIE_SECURE: z.string().default('false').transform((value) => value === 'true'),
  RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300),
  TRUST_PROXY: z.coerce.number().int().min(0).max(2).default(1),
  UPLOAD_DIRECTORY: z.string().default('./uploads'),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
});

export type Environment = z.infer<typeof environmentSchema>;

export function parseEnvironment(input: NodeJS.ProcessEnv): Environment {
  const parsed = environmentSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${z.prettifyError(parsed.error)}`);
  }
  if (parsed.data.APP_RUNTIME === 'production') {
    const required = ['DATABASE_URL', 'REDIS_URL', 'FRONTEND_ORIGIN', 'JWT_ACCESS_SECRET'] as const;
    const missing = required.filter((key) => !input[key]?.trim());
    if (missing.length) throw new Error(`Invalid production configuration: missing ${missing.join(', ')}`);
    if (parsed.data.JWT_ACCESS_SECRET.includes('change-me') || parsed.data.JWT_ACCESS_SECRET.includes('CHANGE_ME')) {
      throw new Error('Invalid production configuration: JWT_ACCESS_SECRET must not use a placeholder value');
    }
  }
  return parsed.data;
}

export const env = parseEnvironment(process.env);
