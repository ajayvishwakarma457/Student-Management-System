import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    'Invalid MongoDB ObjectId'
  );

// Create subject
export const createSubjectSchema = z.strictObject({
  courseId: objectIdSchema,

  subjectCode: z
    .string()
    .trim()
    .min(1, 'Subject code is required')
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

  credits: z
    .number()
    .int()
    .min(1, 'Credits must be at least 1'),
});

// Update subject
export const updateSubjectSchema =
  createSubjectSchema
    .omit({
      courseId: true,
      subjectCode: true,
    })
    .partial()
    .refine(
      (data) => Object.keys(data).length > 0,
      {
        message: 'At least one field must be provided',
      }
    );

// Validate subject ID
export const subjectIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Query parameters
export const subjectQuerySchema = z.strictObject({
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

  courseId: objectIdSchema.optional(),

  sortBy: z
    .enum([
      'name',
      'subjectCode',
      'credits',
      'createdAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

// Infer TypeScript types
export type CreateSubjectInput = z.infer<
  typeof createSubjectSchema
>;

export type UpdateSubjectInput = z.infer<
  typeof updateSubjectSchema
>;

export type SubjectQueryInput = z.infer<
  typeof subjectQuerySchema
>;