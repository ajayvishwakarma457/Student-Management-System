import { Router } from 'express';

import { dashboardController } from './dashboard.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import { dashboardQuerySchema } from './dashboard.validation.js';

const router = Router();

// Get complete Admin Dashboard
router.get(
  '/',
  validate(dashboardQuerySchema, 'query'),
  dashboardController.getAdminDashboard
);

export default router;