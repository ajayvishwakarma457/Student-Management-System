import { z } from 'zod';

import { EnrollmentStatus } from './enrollment.types.js';

// MongoDB ObjectId validation
const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    'Invalid MongoDB ObjectId'
  );

// Create enrollment
export const createEnrollmentSchema = z.strictObject({
  studentId: objectIdSchema,

  courseId: objectIdSchema,

  enrollmentDate: z
    .iso.date()
    .transform((value) => new Date(value))
    .optional(),
});

// Update enrollment
export const updateEnrollmentSchema = z.strictObject({
  status: z.enum(EnrollmentStatus),
});

// Enrollment ID validation
export const enrollmentIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Student ID validation
export const enrollmentStudentIdSchema = z.strictObject({
  studentId: objectIdSchema,
});

// Course ID validation
export const enrollmentCourseIdSchema = z.strictObject({
  courseId: objectIdSchema,
});

// Get all enrollments query validation
export const enrollmentQuerySchema = z.strictObject({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(10),

  studentId: objectIdSchema.optional(),

  courseId: objectIdSchema.optional(),

  status: z.enum(EnrollmentStatus).optional(),

  sortBy: z
    .enum([
      'enrollmentDate',
      'createdAt',
      'updatedAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

// TypeScript types
export type CreateEnrollmentInput = z.infer<
  typeof createEnrollmentSchema
>;

export type UpdateEnrollmentInput = z.infer<
  typeof updateEnrollmentSchema
>;

export type EnrollmentQueryInput = z.infer<
  typeof enrollmentQuerySchema
>;