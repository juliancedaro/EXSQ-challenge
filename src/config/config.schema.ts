import { z } from 'zod';

export const configSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1, 'Database URL is required'),
  NHTSA_API_BASE_URL: z
    .string()
    .url()
    .default('https://vpic.nhtsa.dot.gov/api'),
  LOG_LEVEL: z
    .enum(['error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
});

export type ConfigSchema = z.infer<typeof configSchema>;

