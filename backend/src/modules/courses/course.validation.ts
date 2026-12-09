import { z } from 'zod';

import { CourseStatus } from './course.types.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    'Invalid MongoDB ObjectId'
  );

// Create course
export const createCourseSchema = z.strictObject({
  courseCode: z
    .string()
    .trim()
    .min(1, 'Course code is required')
    .max(30)
    .toUpperCase(),

  name: z
    .string()
    .trim()
    .min(2)
    .max(150),

  description: z
    .string()
    .trim()
    .max(2000)
    .optional(),

  teacherId: objectIdSchema,

  durationInMonths: z
    .number()
    .int()
    .min(1, 'Course duration must be at least 1 month')
    .max(120),

  status: z
    .enum(CourseStatus)
    .default(CourseStatus.ACTIVE),
});

// Update course
export const updateCourseSchema =
  createCourseSchema
    .omit({
      courseCode: true,
    })
    .partial()
    .extend({
      status: z.enum(CourseStatus).optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      {
        message: 'At least one field must be provided',
      }
    );

// Validate course ID
export const courseIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Query parameters
export const courseQuerySchema = z.strictObject({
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

  search: z
    .string()
    .trim()
    .max(100)
    .optional(),

  status: z
    .enum(CourseStatus)
    .optional(),

  teacherId: objectIdSchema.optional(),

  sortBy: z
    .enum([
      'name',
      'courseCode',
      'durationInMonths',
      'createdAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

// Infer TypeScript types
export type CreateCourseInput = z.infer<
  typeof createCourseSchema
>;

export type UpdateCourseInput = z.infer<
  typeof updateCourseSchema
>;

export type CourseQueryInput = z.infer<
  typeof courseQuerySchema
>;