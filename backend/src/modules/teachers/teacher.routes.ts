import { Router } from 'express';

import { teacherController } from './teacher.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createTeacherSchema,
  updateTeacherSchema,
  teacherIdSchema,
  teacherQuerySchema,
} from './teacher.validation.js';

const router = Router();

// Create teacher
router.post(
  '/',
  validate(createTeacherSchema, 'body'),
  teacherController.createTeacher
);

// Get all teachers
router.get(
  '/',
  validate(teacherQuerySchema, 'query'),
  teacherController.getAllTeachers
);

// Get teacher by ID
router.get(
  '/:id',
  validate(teacherIdSchema, 'params'),
  teacherController.getTeacherById
);

// Update teacher
router.patch(
  '/:id',
  validate(teacherIdSchema, 'params'),
  validate(updateTeacherSchema, 'body'),
  teacherController.updateTeacher
);

// Delete teacher
router.delete(
  '/:id',
  validate(teacherIdSchema, 'params'),
  teacherController.deleteTeacher
);

export default router;