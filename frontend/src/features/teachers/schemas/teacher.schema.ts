import { z } from 'zod';

export const teacherSchema = z.object({
  employeeCode: z.string()
    .trim()
    .min(1, 'Employee code is required')
    .max(30)
    .toUpperCase()
    .regex(
      /^[A-Z0-9-]+$/,
      'Invalid employee code'
    ),

  firstName: z.string()
    .trim()
    .min(2, 'First name is required')
    .max(50),

  lastName: z.string()
    .trim()
    .min(1, 'Last name is required')
    .max(50),

  email: z.string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email')),

  phone: z.string()
    .trim()
    .regex(
      /^\+?[1-9]\d{7,14}$/,
      'Enter a valid phone number'
    ),

  qualification: z.string()
    .trim()
    .min(2, 'Qualification is required')
    .max(100),

  specialization: z.string()
    .trim()
    .min(2, 'Specialization is required')
    .max(100),
});

export type TeacherFormValues =
  z.infer<typeof teacherSchema>;