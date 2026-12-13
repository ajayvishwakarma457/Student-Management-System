import { z } from 'zod';

export function getAttendanceToday(): string {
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

export const attendanceStatusSchema = z.enum([
  'PRESENT',
  'ABSENT',
  'LATE',
  'EXCUSED',
]);

export const attendanceDateSchema = z.iso.date()
  .refine(
    (date) => date <= getAttendanceToday(),
    'Attendance date cannot be in the future.'
  );

export const attendanceFiltersSchema = z.object({
  courseId: z.string().trim().min(1),
  subjectId: z.string().trim().min(1),
  date: attendanceDateSchema,
});

export const attendanceRecordSchema = z.object({
  studentId: z.string().trim().min(1),

  status: attendanceStatusSchema,

  remarks: z.string()
    .trim()
    .max(500, 'Remarks cannot exceed 500 characters.'),
});

export const bulkAttendanceSchema =
  attendanceFiltersSchema.extend({
    records: z.array(attendanceRecordSchema)
      .min(1, 'Select at least one student.')
      .max(500, 'Maximum 500 records per request.'),
  }).superRefine((data, context) => {
    const studentIds = new Set<string>();

    data.records.forEach((record, index) => {
      if (studentIds.has(record.studentId)) {
        context.addIssue({
          code: 'custom',
          path: ['records', index, 'studentId'],
          message: 'Duplicate student record.',
        });
      }

      studentIds.add(record.studentId);
    });
  });