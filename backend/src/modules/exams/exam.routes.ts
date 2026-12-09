import { Router } from 'express';

import { examController } from './exam.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createExamSchema,
  updateExamSchema,
  examIdSchema,
  examSubjectIdSchema,
  examQuerySchema,
  upcomingExamQuerySchema,
} from './exam.validation.js';

const router = Router();

// Create examination
router.post(
  '/',
  validate(createExamSchema, 'body'),
  examController.createExam
);

// Get all examinations
router.get(
  '/',
  validate(examQuerySchema, 'query'),
  examController.getAllExams
);

// Get upcoming examinations
router.get(
  '/upcoming',
  validate(upcomingExamQuerySchema, 'query'),
  examController.getUpcomingExams
);

// Get examinations by subject
router.get(
  '/subject/:subjectId',
  validate(examSubjectIdSchema, 'params'),
  validate(examQuerySchema, 'query'),
  examController.getExamsBySubject
);

// Get examination by ID
router.get(
  '/:id',
  validate(examIdSchema, 'params'),
  examController.getExamById
);

// Update examination
router.patch(
  '/:id',
  validate(examIdSchema, 'params'),
  validate(updateExamSchema, 'body'),
  examController.updateExam
);

// Delete examination
router.delete(
  '/:id',
  validate(examIdSchema, 'params'),
  examController.deleteExam
);

export default router;