import { Router } from 'express';

import { enrollmentController } from './enrollment.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createEnrollmentSchema,
  updateEnrollmentSchema,
  enrollmentIdSchema,
  enrollmentStudentIdSchema,
  enrollmentCourseIdSchema,
  enrollmentQuerySchema,
} from './enrollment.validation.js';

const router = Router();

// Create enrollment
router.post(
  '/',
  validate(createEnrollmentSchema, 'body'),
  enrollmentController.createEnrollment
);

// Get all enrollments
router.get(
  '/',
  validate(enrollmentQuerySchema, 'query'),
  enrollmentController.getAllEnrollments
);

// Get student's enrollments
router.get(
  '/student/:studentId',
  validate(enrollmentStudentIdSchema, 'params'),
  validate(enrollmentQuerySchema, 'query'),
  enrollmentController.getEnrollmentsByStudent
);

// Get course's enrollments
router.get(
  '/course/:courseId',
  validate(enrollmentCourseIdSchema, 'params'),
  validate(enrollmentQuerySchema, 'query'),
  enrollmentController.getEnrollmentsByCourse
);

// Get enrollment by ID
router.get(
  '/:id',
  validate(enrollmentIdSchema, 'params'),
  enrollmentController.getEnrollmentById
);

// Update enrollment status
router.patch(
  '/:id',
  validate(enrollmentIdSchema, 'params'),
  validate(updateEnrollmentSchema, 'body'),
  enrollmentController.updateEnrollment
);

// Delete enrollment
router.delete(
  '/:id',
  validate(enrollmentIdSchema, 'params'),
  enrollmentController.deleteEnrollment
);

export default router;