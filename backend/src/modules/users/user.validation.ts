import { z } from 'zod';

import { UserRole } from '../../constants/roles.js';

// MongoDB ObjectId validation
const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    'Invalid MongoDB ObjectId'
  );

// Name validation
const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must contain at least 2 characters')
  .max(100, 'Name cannot exceed 100 characters');

// Email validation
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

// Password validation
export const passwordSchema = z
  .string()
  .min(12, 'Password must contain at least 12 characters')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password cannot exceed 72 UTF-8 bytes'
  );

// Create user validation
export const createUserSchema = z.strictObject({
  name: nameSchema,

  email: emailSchema,

  password: passwordSchema,

  role: z.enum(UserRole).default(UserRole.STUDENT),
});

// Update user validation
export const updateUserSchema = z
  .strictObject({
    name: nameSchema.optional(),

    email: emailSchema.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided'
  );

// User ID validation
export const userIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Account status validation
export const updateUserStatusSchema = z.strictObject({
  isActive: z.boolean(),
});

// Admin password reset validation
export const resetUserPasswordSchema = z.strictObject({
  password: passwordSchema,
});

// User filtering and pagination
export const userQuerySchema = z.strictObject({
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
    .min(1)
    .max(100)
    .optional(),

  role: z.enum(UserRole).optional(),

  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),

  sortBy: z
    .enum([
      'name',
      'email',
      'role',
      'createdAt',
      'updatedAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

// TypeScript input types
export type CreateUserInput = z.infer<
  typeof createUserSchema
>;

export type UpdateUserInput = z.infer<
  typeof updateUserSchema
>;

export type UpdateUserStatusInput = z.infer<
  typeof updateUserStatusSchema
>;

export type ResetUserPasswordInput = z.infer<
  typeof resetUserPasswordSchema
>;

export type UserQueryInput = z.infer<
  typeof userQuerySchema
>;