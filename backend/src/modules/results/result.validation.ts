import { z } from 'zod';

import {
  ResultGrade,
  ResultStatus,
} from './result.types.js';

// MongoDB ObjectId validation
const objectIdSchema = z.string().regex(
  /^[a-fA-F0-9]{24}$/,
  'Invalid MongoDB ObjectId'
);

// Obtained marks validation
const obtainedMarksSchema = z.number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);

// Remarks validation
const remarksSchema = z.string()
  .trim()
  .max(500);

// Create result
export const createResultSchema = z.strictObject({
  studentId: objectIdSchema,

  examId: objectIdSchema,

  obtainedMarks: obtainedMarksSchema,

  remarks: remarksSchema.optional(),
});

// Update result
export const updateResultSchema = z.strictObject({
  obtainedMarks: obtainedMarksSchema.optional(),

  remarks: remarksSchema.optional(),
})
.refine(
  (data) => Object.keys(data).length > 0,
  {
    message: 'At least one field must be provided',
  }
);

// Result ID
export const resultIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Student ID
export const resultStudentIdSchema = z.strictObject({
  studentId: objectIdSchema,
});

// Exam ID
export const resultExamIdSchema = z.strictObject({
  examId: objectIdSchema,
});

// Reusable pagination schema
const paginationSchema = z.strictObject({
  page: z.coerce.number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(10),
});

// Get all results query
export const resultQuerySchema =
  paginationSchema.extend({
    studentId: objectIdSchema.optional(),

    examId: objectIdSchema.optional(),

    grade: z.enum(ResultGrade).optional(),

    status: z.enum(ResultStatus).optional(),

    sortBy: z.enum([
      'obtainedMarks',
      'grade',
      'status',
      'createdAt',
      'updatedAt',
    ]).default('createdAt'),

    sortOrder: z.enum([
      'asc',
      'desc',
    ]).default('desc'),
  });

// Student report card query
export const reportCardQuerySchema = z.strictObject({
  courseId: objectIdSchema.optional(),

  subjectId: objectIdSchema.optional(),
});

// Examination statistics query
export const examStatisticsQuerySchema =
  z.strictObject({});

// TypeScript types
export type CreateResultInput =
  z.infer<typeof createResultSchema>;

export type UpdateResultInput =
  z.infer<typeof updateResultSchema>;

export type ResultQueryInput =
  z.infer<typeof resultQuerySchema>;

export type ReportCardQueryInput =
  z.infer<typeof reportCardQuerySchema>;

export type ExamStatisticsQueryInput =
  z.infer<typeof examStatisticsQuerySchema>;