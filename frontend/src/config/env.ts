import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

const envSchema = z.object({
  VITE_APP_NAME: z.string().min(1),

  VITE_APP_VERSION: z.string().min(1),

  VITE_API_BASE_URL: z.url({
    protocol: /^https?$/,
  }),

  VITE_API_TIMEOUT: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000),

  VITE_ENABLE_MOCK_AUTH: booleanString,

  VITE_ENABLE_DEBUG: booleanString,
});

const result = envSchema.safeParse(import.meta.env);

if (!result.success) {
  const invalidFields = result.error.issues
    .map((issue) => issue.path.join('.'))
    .join(', ');

  throw new Error(
    `Invalid frontend configuration: ${invalidFields}`
  );
}

const config = result.data;

if (
  import.meta.env.PROD &&
  !config.VITE_API_BASE_URL.startsWith('https://')
) {
  throw new Error(
    'Production API URL must use HTTPS.'
  );
}

if (
  import.meta.env.PROD &&
  config.VITE_ENABLE_MOCK_AUTH
) {
  throw new Error(
    'Mock authentication is prohibited in production.'
  );
}

export const env = Object.freeze({
  APP_NAME: config.VITE_APP_NAME,

  APP_VERSION: config.VITE_APP_VERSION,

  API_BASE_URL: config.VITE_API_BASE_URL.replace(/\/+$/, ''),

  API_TIMEOUT: config.VITE_API_TIMEOUT,

  ENABLE_MOCK_AUTH:
    import.meta.env.DEV &&
    config.VITE_ENABLE_MOCK_AUTH,

  ENABLE_DEBUG:
    import.meta.env.DEV &&
    config.VITE_ENABLE_DEBUG,

  MODE: import.meta.env.MODE,

  IS_DEVELOPMENT: import.meta.env.DEV,

  IS_PRODUCTION: import.meta.env.PROD,
});