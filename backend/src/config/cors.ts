import type { CorsOptions } from 'cors';
import { env } from './env.js';

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    callback(null, origin === env.CORS_ORIGIN);
  },

  methods: [
    'GET',
    'HEAD',
    'POST',
    'PATCH',
    'DELETE',
    'OPTIONS',
  ],

  allowedHeaders: [
    'Content-Type',
    'Authorization',
  ],

  exposedHeaders: ['X-Request-Id'],

  credentials: true,

  maxAge: 600,

  optionsSuccessStatus: 204,
};