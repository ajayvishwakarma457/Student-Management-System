import { z } from 'zod';

export function getToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const enrollmentDateSchema = z.iso.date()
  .refine(
    (date) => date <= getToday(),
    'Enrollment date cannot be in the future.'
  );

export const updateEnrollmentSchema = z.object({
  enrollmentDate: enrollmentDateSchema,

  notes: z.string()
    .trim()
    .max(1000, 'Notes cannot exceed 1000 characters.'),
});

export const enrollmentSchema =
  updateEnrollmentSchema.extend({
    studentId: z.string()
      .trim()
      .min(1, 'Select a student.'),

    courseId: z.string()
      .trim()
      .min(1, 'Select a course.'),
  });

export const enrollmentStatusSchema = z.enum([
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
]);

export type EnrollmentFormValues =
  z.infer<typeof enrollmentSchema>;