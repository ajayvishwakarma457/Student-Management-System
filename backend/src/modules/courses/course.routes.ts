import { Router } from 'express';

import { courseController } from './course.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createCourseSchema,
  updateCourseSchema,
  courseIdSchema,
  courseQuerySchema,
} from './course.validation.js';

const router = Router();

// Create course
router.post(
  '/',
  validate(createCourseSchema, 'body'),
  courseController.createCourse
);

// Get all courses
router.get(
  '/',
  validate(courseQuerySchema, 'query'),
  courseController.getAllCourses
);

// Get course by ID
router.get(
  '/:id',
  validate(courseIdSchema, 'params'),
  courseController.getCourseById
);

// Update course
router.patch(
  '/:id',
  validate(courseIdSchema, 'params'),
  validate(updateCourseSchema, 'body'),
  courseController.updateCourse
);

// Delete course
router.delete(
  '/:id',
  validate(courseIdSchema, 'params'),
  courseController.deleteCourse
);

export default router;