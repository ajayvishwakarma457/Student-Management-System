import { Router } from 'express';

import { resultController } from './result.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createResultSchema,
  updateResultSchema,
  resultIdSchema,
  resultStudentIdSchema,
  resultExamIdSchema,
  resultQuerySchema,
  reportCardQuerySchema,
} from './result.validation.js';

const router = Router();

// Create result
router.post(
  '/',
  validate(createResultSchema, 'body'),
  resultController.createResult
);

// Get all results
router.get(
  '/',
  validate(resultQuerySchema, 'query'),
  resultController.getAllResults
);

// Get student report card
router.get(
  '/student/:studentId/report-card',
  validate(resultStudentIdSchema, 'params'),
  validate(reportCardQuerySchema, 'query'),
  resultController.getStudentReportCard
);

// Get examination statistics
router.get(
  '/exam/:examId/statistics',
  validate(resultExamIdSchema, 'params'),
  resultController.getExamStatistics
);

// Get results by student
router.get(
  '/student/:studentId',
  validate(resultStudentIdSchema, 'params'),
  validate(resultQuerySchema, 'query'),
  resultController.getResultsByStudent
);

// Get results by examination
router.get(
  '/exam/:examId',
  validate(resultExamIdSchema, 'params'),
  validate(resultQuerySchema, 'query'),
  resultController.getResultsByExam
);

// Get result by ID
router.get(
  '/:id',
  validate(resultIdSchema, 'params'),
  resultController.getResultById
);

// Update result
router.patch(
  '/:id',
  validate(resultIdSchema, 'params'),
  validate(updateResultSchema, 'body'),
  resultController.updateResult
);

// Delete result
router.delete(
  '/:id',
  validate(resultIdSchema, 'params'),
  resultController.deleteResult
);

export default router;