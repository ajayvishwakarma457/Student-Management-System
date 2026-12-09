import { Router } from 'express';

import { attendanceController } from './attendance.controller.js';

import { validate } from '../../middleware/validate.middleware.js';

import {
  createAttendanceSchema,
  updateAttendanceSchema,
  attendanceIdSchema,
  attendanceStudentIdSchema,
  attendanceSubjectIdSchema,
  attendanceQuerySchema,
  attendanceSummaryQuerySchema,
} from './attendance.validation.js';

const router = Router();

// Mark attendance
router.post(
  '/',
  validate(createAttendanceSchema, 'body'),
  attendanceController.createAttendance
);

// Get all attendance records
router.get(
  '/',
  validate(attendanceQuerySchema, 'query'),
  attendanceController.getAllAttendance
);

// Get student attendance summary
router.get(
  '/student/:studentId/summary',
  validate(attendanceStudentIdSchema, 'params'),
  validate(attendanceSummaryQuerySchema, 'query'),
  attendanceController.getStudentSummary
);

// Get attendance by student
router.get(
  '/student/:studentId',
  validate(attendanceStudentIdSchema, 'params'),
  validate(attendanceQuerySchema, 'query'),
  attendanceController.getAttendanceByStudent
);

// Get attendance by subject
router.get(
  '/subject/:subjectId',
  validate(attendanceSubjectIdSchema, 'params'),
  validate(attendanceQuerySchema, 'query'),
  attendanceController.getAttendanceBySubject
);

// Get attendance by ID
router.get(
  '/:id',
  validate(attendanceIdSchema, 'params'),
  attendanceController.getAttendanceById
);

// Update attendance
router.patch(
  '/:id',
  validate(attendanceIdSchema, 'params'),
  validate(updateAttendanceSchema, 'body'),
  attendanceController.updateAttendance
);

// Delete attendance
router.delete(
  '/:id',
  validate(attendanceIdSchema, 'params'),
  attendanceController.deleteAttendance
);

export default router;