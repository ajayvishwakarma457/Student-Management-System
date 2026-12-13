import { z } from 'zod';

export const resultRecordSchema = z.object({
  studentId: z.string().trim().min(1),

  marksObtained: z.number()
    .int()
    .min(0, 'Marks cannot be negative.')
    .max(1000),

  remarks: z.string()
    .trim()
    .max(500),
});

export const bulkResultSchema = z.object({
  examId: z.string().trim().min(1),

  records: z.array(resultRecordSchema)
    .min(1)
    .max(500),

}).superRefine((data, context) => {
  const studentIds = new Set<string>();

  data.records.forEach((record, index) => {
    if (studentIds.has(record.studentId)) {
      context.addIssue({
        code: 'custom',
        path: ['records', index, 'studentId'],
        message: 'Duplicate student result.',
      });
    }

    studentIds.add(record.studentId);
  });
});