import { z } from 'zod';

// MongoDB ObjectId validation
const objectIdSchema = z.string().regex(
  /^[a-fA-F0-9]{24}$/,
  'Invalid MongoDB ObjectId'
);

// ISO datetime with timezone support
const dateTimeSchema = z.iso.datetime({
  offset: true,
}).transform((value) => new Date(value));

// Exam name validation
const examNameSchema = z.string()
  .trim()
  .min(2)
  .max(150);

// Marks validation
const marksSchema = z.number()
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER);

// Reusable exam fields
const examFieldsSchema = z.strictObject({
  subjectId: objectIdSchema,

  name: examNameSchema,

  examDate: dateTimeSchema,

  totalMarks: marksSchema,

  passingMarks: marksSchema,
});

// Create exam
export const createExamSchema = examFieldsSchema
  .refine(
    (data) => data.passingMarks <= data.totalMarks,
    {
      message: 'Passing marks cannot exceed total marks',
      path: ['passingMarks'],
    }
  );

// Update exam
export const updateExamSchema = examFieldsSchema
  .omit({
    subjectId: true,
  })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: 'At least one field must be provided',
    }
  )
  .refine(
    (data) =>
      data.totalMarks === undefined ||
      data.passingMarks === undefined ||
      data.passingMarks <= data.totalMarks,
    {
      message: 'Passing marks cannot exceed total marks',
      path: ['passingMarks'],
    }
  );

// Exam ID
export const examIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Subject ID
export const examSubjectIdSchema = z.strictObject({
  subjectId: objectIdSchema,
});

// Reusable pagination fields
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

// Get all exams query
export const examQuerySchema = paginationSchema
  .extend({
    search: z.string()
      .trim()
      .min(1)
      .max(100)
      .optional(),

    subjectId: objectIdSchema.optional(),

    fromDate: dateTimeSchema.optional(),

    toDate: dateTimeSchema.optional(),

    sortBy: z.enum([
      'name',
      'examDate',
      'totalMarks',
      'passingMarks',
      'createdAt',
      'updatedAt',
    ]).default('examDate'),

    sortOrder: z.enum([
      'asc',
      'desc',
    ]).default('desc'),
  })
  .refine(
    (data) =>
      !data.fromDate ||
      !data.toDate ||
      data.fromDate <= data.toDate,
    {
      message: 'fromDate cannot be greater than toDate',
      path: ['toDate'],
    }
  );

// Upcoming exams query
export const upcomingExamQuerySchema =
  paginationSchema.extend({
    subjectId: objectIdSchema.optional(),

    toDate: dateTimeSchema.optional(),
  });

// TypeScript types
export type CreateExamInput =
  z.infer<typeof createExamSchema>;

export type UpdateExamInput =
  z.infer<typeof updateExamSchema>;

export type ExamQueryInput =
  z.infer<typeof examQuerySchema>;

export type UpcomingExamQueryInput =
  z.infer<typeof upcomingExamQuerySchema>;