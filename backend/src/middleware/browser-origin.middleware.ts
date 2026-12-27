import type { RequestHandler } from 'express';

import { env } from '../config/env.js';
import { ApiError } from '../utils/api-error.js';

export const requireBrowserOrigin: RequestHandler = (
  req,
  _res,
  next
) => {
  const origin = req.get('Origin');

  if (origin !== env.CORS_ORIGIN) {
    return next(
      new ApiError(
        403,
        'Untrusted request origin'
      )
    );
  }

  next();
};