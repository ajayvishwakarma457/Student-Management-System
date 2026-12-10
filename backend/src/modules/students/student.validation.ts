import { z } from 'zod';

import { StudentStatus } from './student.types.js';

const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

// Create student validation
export const createStudentSchema = z.strictObject({
  userId: objectIdSchema.optional(),

  studentCode: z
    .string()
    .trim()
    .min(1, 'Student code is required')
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
    .max(254)
    .pipe(z.email()),

  phone: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .optional(),

  admissionDate: z
    .iso.date()
    .transform((value) => new Date(value))
    .optional(),

  status: z
    .enum(StudentStatus)
    .default(StudentStatus.ACTIVE),
});

// Update student validation
export const updateStudentSchema = createStudentSchema
  .omit({
    studentCode: true,
    userId: true,
  })
  .extend({ status: z.enum(StudentStatus) })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: 'At least one field must be provided',
    }
  );

// Student ID validation
export const studentIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Student list query validation
export const studentQuerySchema = z.strictObject({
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
    .enum(StudentStatus)
    .optional(),

  sortBy: z
    .enum([
      'firstName',
      'lastName',
      'admissionDate',
      'createdAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

// Infer TypeScript types from Zod
export type CreateStudentInput = z.infer<
  typeof createStudentSchema
>;

export type UpdateStudentInput = z.infer<
  typeof updateStudentSchema
>;

export type StudentQueryInput = z.infer<
  typeof studentQuerySchema
>;
