import { z } from 'zod';

import { TeacherStatus } from './teacher.types.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    'Invalid MongoDB ObjectId'
  );

// Create teacher
export const createTeacherSchema = z.strictObject({
  userId: objectIdSchema.optional(),

  teacherCode: z
    .string()
    .trim()
    .min(1, 'Teacher code is required')
    .max(30)
    .toUpperCase(),

  firstName: z
    .string()
    .trim()
    .min(2)
    .max(50),

  lastName: z
    .string()
    .trim()
    .min(1)
    .max(50),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email()),

  phone: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .optional(),

  qualification: z
    .string()
    .trim()
    .min(1, 'Qualification is required')
    .max(200),

  specialization: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .optional(),

  status: z
    .enum(TeacherStatus)
    .default(TeacherStatus.ACTIVE),
});

// Update teacher
export const updateTeacherSchema =
  createTeacherSchema
    .omit({
      teacherCode: true,
      userId: true,
    })
    .partial()
    .extend({
      status: z.enum(TeacherStatus).optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      {
        message: 'At least one field must be provided',
      }
    );

// Validate teacher ID
export const teacherIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Query parameters
export const teacherQuerySchema = z.strictObject({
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
    .enum(TeacherStatus)
    .optional(),

  specialization: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .optional(),

  sortBy: z
    .enum([
      'firstName',
      'lastName',
      'qualification',
      'createdAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

// Infer TypeScript types
export type CreateTeacherInput = z.infer<
  typeof createTeacherSchema
>;

export type UpdateTeacherInput = z.infer<
  typeof updateTeacherSchema
>;

export type TeacherQueryInput = z.infer<
  typeof teacherQuerySchema
>;