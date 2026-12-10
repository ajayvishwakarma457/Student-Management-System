import { auditRejection } from '../utils/security-audit.js';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/api-error.js';

const fifteenMinutes = 15 * 60 * 1000;

function createLimiter(identifier: string, limit: number, windowMs: number,
  message: string, perUser = false, skipSuccessfulRequests = false) {
  return rateLimit({
    identifier, limit, windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: (req) => req.method === 'OPTIONS',
    keyGenerator: (req: Request) => {
      if (perUser && req.user) return `user:${req.user.id}`;
      return `ip:${ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? 'unknown')}`;
    },
    handler: (req, res, next) => {
      auditRejection(req, { action: 'RATE_LIMIT_EXCEEDED', resourceType: 'API', severity: 'WARNING', reasonCode: 'RATE_LIMIT' });
      res.setHeader('Cache-Control', 'no-store');
      next(new ApiError(429, message));
    },
  });
}

export const globalApiLimiter = createLimiter('global', env.RATE_LIMIT_GLOBAL_MAX,
  env.RATE_LIMIT_GLOBAL_WINDOW_MS, 'Too many requests. Please try again later.');
export const loginLimiter = createLimiter('login', 10, fifteenMinutes,
  'Too many login attempts. Please try again later.', false, true);
export const refreshLimiter = createLimiter('refresh', 30, fifteenMinutes,
  'Too many refresh requests. Please try again later.');
export const logoutLimiter = createLimiter('logout', 30, fifteenMinutes,
  'Too many logout requests.');
export const changePasswordLimiter = createLimiter('change-password', 5, fifteenMinutes,
  'Too many password change requests. Please try again later.', true);
export const logoutAllLimiter = createLimiter('logout-all', 10, fifteenMinutes,
  'Too many logout-all requests.', true);
export const adminPasswordResetLimiter = createLimiter('admin-password-reset', 10, fifteenMinutes,
  'Too many password reset requests. Please try again later.', true);
