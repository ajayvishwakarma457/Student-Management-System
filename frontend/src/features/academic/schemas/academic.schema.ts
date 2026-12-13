import { z } from 'zod';

const baseSchema = z.object({
  code: z.string()
    .trim()
    .min(1, 'Code is required')
    .max(30)
    .toUpperCase()
    .regex(/^[A-Z0-9-]+$/, 'Invalid code'),

  name: z.string()
    .trim()
    .min(2, 'Name is required')
    .max(100),

  description: z.string()
    .trim()
    .max(1000),
});

export const courseSchema = baseSchema.extend({
  teacherId: z.string().trim().min(
    1,
    'Select a teacher'
  ),
});

export const subjectSchema = baseSchema.extend({
  courseId: z.string().trim().min(
    1,
    'Select a course'
  ),

  credits: z.number()
    .int()
    .min(1)
    .max(20),
});

export const academicFormSchema = baseSchema.extend({
  parentId: z.string().trim().min(
    1,
    'Select a related record'
  ),

  credits: z.number()
    .int()
    .min(1)
    .max(20),
});

export type AcademicFormValues =
  z.infer<typeof academicFormSchema>;