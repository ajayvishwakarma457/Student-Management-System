import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

export const durationSeconds = (value: string): number => {
  const match = /^([1-9]\d*)([smhd])$/.exec(value);
  if (!match) return NaN;
  const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return Number(match[1]) * units[match[2]!]!;
};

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
    .refine(v => durationSeconds(v) >= 1 && durationSeconds(v) <= 900, 'Access lifetime must be at most 15 minutes')
    .default('15m'),

  JWT_REFRESH_SECRET: z.string().min(32),

  JWT_REFRESH_EXPIRES_IN: z
    .string()
    .regex(/^[1-9]\d*[smhd]$/)
    .refine(v => durationSeconds(v) >= 1 && durationSeconds(v) <= 604800, 'Refresh lifetime must be at most 7 days')
    .default('7d'),

  JWT_SESSION_MAX_AGE_SECONDS: z.coerce.number().int().min(1).max(2592000).default(2592000),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().min(1).max(100000).default(300),
  RATE_LIMIT_GLOBAL_WINDOW_MS: z.coerce.number().int().min(1000).max(86400000).default(60000),

  CORS_ORIGIN: z.url().refine((value) => {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && value === url.origin;
    } catch { return false; }
  }, 'CORS_ORIGIN must be an exact HTTP or HTTPS origin without a trailing slash')
}).refine(
  (data) => data.JWT_SECRET !== data.JWT_REFRESH_SECRET,
  {
    message: 'Access and refresh token secrets must be different',
    path: ['JWT_REFRESH_SECRET']
  }
);

const result = envSchema.refine(
  (data) => data.NODE_ENV !== 'production' || data.CORS_ORIGIN.startsWith('https://'),
  { message: 'Production CORS_ORIGIN must use HTTPS', path: ['CORS_ORIGIN'] }
).safeParse(process.env);

if (!result.success) {
  console.error(
    'Invalid environment variables:',
    [...new Set(result.error.issues.map(issue => issue.path[0] ?? "configuration"))]
  );

  process.exit(1);
}

export const env = result.data;