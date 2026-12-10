import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import { authenticate } from '../../middleware/auth.middleware.js';

import { authController } from './auth.controller.js';

const router = Router();

// Login rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many refresh requests. Please try again later.',
  },
});

const logoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many logout requests.',
  },
});

const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password change requests. Please try again later.',
  },
});

const logoutAllLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many logout-all requests.' },
});

// Authentication routes
router.post(
  '/login',
  loginLimiter,
  authController.login
);

router.post(
  '/refresh',
  refreshLimiter,
  authController.refresh
);

router.post(
  '/logout',
  logoutLimiter,
  authController.logout
);

router.get('/me', authenticate, authController.getMe);

router.post('/change-password', changePasswordLimiter, authenticate, authController.changePassword);

router.post('/logout-all', logoutAllLimiter, authenticate, authController.logoutAll);

export default router;