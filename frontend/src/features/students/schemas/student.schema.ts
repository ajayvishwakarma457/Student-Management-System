import { z } from 'zod';

export const studentSchema = z.object({
  firstName: z.string().trim().min(2).max(50),

  lastName: z.string().trim().min(1).max(50),

  email: z.string()
    .trim()
    .toLowerCase()
    .pipe(z.email()),

  rollNumber: z.string()
    .trim()
    .min(1)
    .max(30)
    .toUpperCase()
    .regex(
      /^[A-Z0-9-]+$/,
      'Enter a valid roll number'
    ),
});

export type StudentFormValues =
  z.infer<typeof studentSchema>;