import { z } from 'zod';

export const examTypeSchema = z.enum([
  'MIDTERM',
  'FINAL',
  'UNIT_TEST',
  'PRACTICAL',
]);

export const examStatusSchema = z.enum([
  'SCHEDULED',
  'ONGOING',
  'COMPLETED',
  'CANCELLED',
]);

export function getExamStart(
  date: string,
  time: string
): number {
  return new Date(
    `${date}T${time}:00+05:30`
  ).getTime();
}

export function getExamToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
}

export const examSchema = z.object({
  name: z.string()
    .trim()
    .min(3, 'Exam name is required.')
    .max(150),

  courseId: z.string()
    .trim()
    .min(1, 'Select a course.'),

  subjectId: z.string()
    .trim()
    .min(1, 'Select a subject.'),

  type: examTypeSchema,

  examDate: z.iso.date(),

  startTime: z.string().regex(
    /^([01]\d|2[0-3]):[0-5]\d$/,
    'Enter a valid start time.'
  ),

  duration: z.number()
    .int()
    .min(1)
    .max(480),

  totalMarks: z.number()
    .int()
    .min(1)
    .max(1000),

  passingMarks: z.number()
    .int()
    .min(1),

  description: z.string()
    .trim()
    .max(1000),

}).superRefine((data, context) => {
  if (data.passingMarks > data.totalMarks) {
    context.addIssue({
      code: 'custom',
      path: ['passingMarks'],
      message: 'Passing marks cannot exceed total marks.',
    });
  }

  const start = getExamStart(
    data.examDate,
    data.startTime
  );

  if (!Number.isFinite(start) || start < Date.now()) {
    context.addIssue({
      code: 'custom',
      path: ['examDate'],
      message: 'Exam must be scheduled in the future.',
    });
  }
});

export type ExamFormValues =
  z.infer<typeof examSchema>;