import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  PORT: z.coerce.number().int().min(1).max(65535).default(5000),

  MONGODB_URI: z.string().min(1).refine(
    (value) => /^mongodb(\+srv)?:\/\//.test(value),
    'Invalid MongoDB connection URI'
  ),

  JWT_SECRET: z.string().min(32),

  JWT_EXPIRES_IN: z
    .string()
    .regex(/^[1-9]\d*[smhd]$/)
    .default('15m'),

  JWT_REFRESH_SECRET: z.string().min(32),

  JWT_REFRESH_EXPIRES_IN: z
    .string()
    .regex(/^[1-9]\d*[smhd]$/)
    .default('7d'),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  CORS_ORIGIN: z.url()
}).refine(
  (data) => data.JWT_SECRET !== data.JWT_REFRESH_SECRET,
  {
    message: 'Access and refresh token secrets must be different',
    path: ['JWT_REFRESH_SECRET']
  }
);

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error(
    'Invalid environment variables:',
    z.flattenError(result.error).fieldErrors
  );

  process.exit(1);
}

export const env = result.data;