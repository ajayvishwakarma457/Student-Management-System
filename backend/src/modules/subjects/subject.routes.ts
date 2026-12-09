import { Router } from 'express';

import { subjectController } from './subject.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createSubjectSchema,
  updateSubjectSchema,
  subjectIdSchema,
  subjectQuerySchema,
} from './subject.validation.js';

const router = Router();

// Create subject
router.post(
  '/',
  validate(createSubjectSchema, 'body'),
  subjectController.createSubject
);

// Get all subjects
router.get(
  '/',
  validate(subjectQuerySchema, 'query'),
  subjectController.getAllSubjects
);

// Get subject by ID
router.get(
  '/:id',
  validate(subjectIdSchema, 'params'),
  subjectController.getSubjectById
);

// Update subject
router.patch(
  '/:id',
  validate(subjectIdSchema, 'params'),
  validate(updateSubjectSchema, 'body'),
  subjectController.updateSubject
);

// Delete subject
router.delete(
  '/:id',
  validate(subjectIdSchema, 'params'),
  subjectController.deleteSubject
);

export default router;