import { z } from 'zod';

import { Gender } from './student-profile.types.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    'Invalid MongoDB ObjectId'
  );

// Embedded address validation
export const addressSchema = z.strictObject({
  street: z.string().trim().min(1).max(200).optional(),

  city: z.string().trim().min(1).max(100).optional(),

  state: z.string().trim().min(1).max(100).optional(),

  country: z.string().trim().min(1).max(100).optional(),

  postalCode: z.string().trim().min(1).max(20).optional(),
});

// Create student profile
export const createStudentProfileSchema = z.strictObject({
  studentId: objectIdSchema,

  dateOfBirth: z
    .iso.date()
    .transform((value) => new Date(value))
    .refine(
      (value) => value <= new Date(),
      {
        message: 'Date of birth cannot be in the future',
      }
    ),

  gender: z.enum(Gender).optional(),

  address: addressSchema.optional(),

  guardianName: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  guardianPhone: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .optional(),

  profileImage: z
    .url()
    .max(2048)
    .refine(
      (value) => /^https?:\/\//i.test(value),
      {
        message: 'Profile image must be an HTTP or HTTPS URL',
      }
    )
    .optional(),
});

// Update student profile
export const updateStudentProfileSchema =
  createStudentProfileSchema
    .omit({
      studentId: true,
    })
    .partial()
    .refine(
      (data) => Object.keys(data).length > 0,
      {
        message: 'At least one field must be provided',
      }
    );

// Validate profile ID
export const studentProfileIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Validate student ID
export const profileStudentIdSchema = z.strictObject({
  studentId: objectIdSchema,
});

// Pagination
export const studentProfileQuerySchema = z.strictObject({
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

  gender: z.enum(Gender).optional(),
});

// Infer TypeScript types
export type CreateStudentProfileInput = z.infer<
  typeof createStudentProfileSchema
>;

export type UpdateStudentProfileInput = z.infer<
  typeof updateStudentProfileSchema
>;

export type StudentProfileQueryInput = z.infer<
  typeof studentProfileQuerySchema
>;