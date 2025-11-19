import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  LOG_LEVEL: z.string().default('info'),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  POSTGRES_URL: z.string().url().default('postgres://postgres:postgres@localhost:5432/eterna'),
  QUEUE_NAME: z.string().default('order-exec'),
  WS_BASE_URL: z.string().default('ws://localhost:4000'),
});

export const env = envSchema.parse(process.env);
