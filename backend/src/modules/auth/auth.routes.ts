import { Router } from 'express';

import {
  loginLimiter,
  refreshLimiter,
  logoutLimiter,
  changePasswordLimiter,
  logoutAllLimiter,
} from '../../middleware/rate-limit.middleware.js';

import {
  authenticate,
} from '../../middleware/auth.middleware.js';

import {
  requireBrowserOrigin,
} from '../../middleware/browser-origin.middleware.js';

import { authController } from './auth.controller.js';

const router = Router();

// ===============================
// Existing authentication APIs
// ===============================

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

router.get(
  '/me',
  authenticate,
  authController.getMe
);

router.post(
  '/change-password',
  authenticate,
  changePasswordLimiter,
  authController.changePassword
);

router.post(
  '/logout-all',
  authenticate,
  logoutAllLimiter,
  authController.logoutAll
);

// ===============================
// Browser authentication APIs
// ===============================

router.post(
  '/browser/login',
  requireBrowserOrigin,
  loginLimiter,
  authController.browserLogin
);

router.post(
  '/browser/refresh',
  requireBrowserOrigin,
  refreshLimiter,
  authController.browserRefresh
);


// Browser Logout
router.post(
  '/browser/logout',
  requireBrowserOrigin,
  logoutLimiter,
  authController.browserLogout
);

// Browser Logout All
router.post(
  '/browser/logout-all',
  requireBrowserOrigin,
  authenticate,
  logoutAllLimiter,
  authController.browserLogoutAll
);

// Browser Change Password
router.post(
  '/browser/change-password',
  requireBrowserOrigin,
  authenticate,
  changePasswordLimiter,
  authController.browserChangePassword
);

export default router;