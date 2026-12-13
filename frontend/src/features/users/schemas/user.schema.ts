import { z } from 'zod';

import { ROLES } from '../../../constants/roles';

export const userSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must contain at least 2 characters')
    .max(100, 'Name is too long'),

  email: z
    .email('Enter a valid email address')
    .trim()
    .toLowerCase(),

  role: z.enum([
    ROLES.ADMIN,
    ROLES.TEACHER,
    ROLES.STUDENT,
  ]),
});

export type UserFormValues = z.infer<
  typeof userSchema
>;