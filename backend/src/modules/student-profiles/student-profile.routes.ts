import { Router } from 'express';

import { studentProfileController } from './student-profile.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createStudentProfileSchema,
  updateStudentProfileSchema,
  studentProfileIdSchema,
  profileStudentIdSchema,
  studentProfileQuerySchema,
} from './student-profile.validation.js';

const router = Router();

// Create student profile
router.post(
  '/',
  validate(createStudentProfileSchema, 'body'),
  studentProfileController.createProfile
);

// Get all student profiles
router.get(
  '/',
  validate(studentProfileQuerySchema, 'query'),
  studentProfileController.getAllProfiles
);

// Get profile by student ID
router.get(
  '/student/:studentId',
  validate(profileStudentIdSchema, 'params'),
  studentProfileController.getProfileByStudentId
);

// Get profile by profile ID
router.get(
  '/:id',
  validate(studentProfileIdSchema, 'params'),
  studentProfileController.getProfileById
);

// Update student profile
router.patch(
  '/:id',
  validate(studentProfileIdSchema, 'params'),
  validate(updateStudentProfileSchema, 'body'),
  studentProfileController.updateProfile
);

// Delete student profile
router.delete(
  '/:id',
  validate(studentProfileIdSchema, 'params'),
  studentProfileController.deleteProfile
);

export default router;