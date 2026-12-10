import { Router } from 'express';

import { userController } from './user.controller.js';

import { adminPasswordResetLimiter } from '../../middleware/rate-limit.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';

import {
  createUserSchema,
  updateUserSchema,
  userIdSchema,
  updateUserStatusSchema,
  resetUserPasswordSchema,
  userQuerySchema,
} from './user.validation.js';

const router = Router();

// Create user
router.post(
  '/',
  validate(createUserSchema, 'body'),
  userController.createUser
);

// Get all users
router.get(
  '/',
  validate(userQuerySchema, 'query'),
  userController.getAllUsers
);

// Get user by ID
router.get(
  '/:id',
  validate(userIdSchema, 'params'),
  userController.getUserById
);

// Update user details
router.patch(
  '/:id',
  validate(userIdSchema, 'params'),
  validate(updateUserSchema, 'body'),
  userController.updateUser
);

// Activate or deactivate account
router.patch(
  '/:id/status',
  validate(userIdSchema, 'params'),
  validate(updateUserStatusSchema, 'body'),
  userController.updateUserStatus
);

// Reset user password
router.patch(
  '/:id/reset-password',
  adminPasswordResetLimiter,
  validate(userIdSchema, 'params'),
  validate(resetUserPasswordSchema, 'body'),
  userController.resetUserPassword
);

// Delete user
router.delete(
  '/:id',
  validate(userIdSchema, 'params'),
  userController.deleteUser
);

export default router;