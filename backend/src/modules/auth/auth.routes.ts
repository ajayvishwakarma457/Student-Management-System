import { Router } from 'express';
import { loginLimiter, refreshLimiter, logoutLimiter, changePasswordLimiter, logoutAllLimiter } from '../../middleware/rate-limit.middleware.js';

import { authenticate } from '../../middleware/auth.middleware.js';

import { authController } from './auth.controller.js';

const router = Router();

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

router.post('/change-password', authenticate, changePasswordLimiter, authController.changePassword);

router.post('/logout-all', authenticate, logoutAllLimiter, authController.logoutAll);

export default router;