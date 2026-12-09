import { Router } from 'express';

import { studentController } from './student.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createStudentSchema,
  updateStudentSchema,
  studentIdSchema,
  studentQuerySchema,
} from './student.validation.js';

const router = Router();

// Create student
router.post(
  '/',
  validate(createStudentSchema, 'body'),
  studentController.createStudent
);

// Get all students
router.get(
  '/',
  validate(studentQuerySchema, 'query'),
  studentController.getAllStudents
);

// Get student by ID
router.get(
  '/:id',
  validate(studentIdSchema, 'params'),
  studentController.getStudentById
);

// Update student
router.patch(
  '/:id',
  validate(studentIdSchema, 'params'),
  validate(updateStudentSchema, 'body'),
  studentController.updateStudent
);

// Delete student
router.delete(
  '/:id',
  validate(studentIdSchema, 'params'),
  studentController.deleteStudent
);

export default router;