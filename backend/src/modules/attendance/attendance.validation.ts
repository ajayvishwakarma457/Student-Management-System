import { z } from 'zod';

import { AttendanceStatus } from './attendance.types.js';

// MongoDB ObjectId validation
const objectIdSchema = z.string().regex(
  /^[a-fA-F0-9]{24}$/,
  'Invalid MongoDB ObjectId'
);

// Calendar date converted to UTC midnight
const dateSchema = z.iso.date().transform(
  (value) => new Date(`${value}T00:00:00.000Z`)
);

// Current calendar date in the institution's timezone
const getToday = (): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
};

// Attendance cannot be marked for a future date
const attendanceDateSchema = dateSchema.refine(
  (date) =>
    date.getTime() <=
    new Date(`${getToday()}T00:00:00.000Z`).getTime(),
  {
    message: 'Attendance date cannot be in the future',
  }
);

// Create attendance
export const createAttendanceSchema = z.strictObject({
  studentId: objectIdSchema,

  subjectId: objectIdSchema,

  date: attendanceDateSchema,

  status: z.enum(AttendanceStatus),

  remarks: z.string()
    .trim()
    .max(500)
    .optional(),
});

// Update attendance
export const updateAttendanceSchema =
  createAttendanceSchema
    .omit({
      studentId: true,
      subjectId: true,
      date: true,
    })
    .partial()
    .refine(
      (data) => Object.keys(data).length > 0,
      {
        message: 'At least one field must be provided',
      }
    );

// Attendance ID
export const attendanceIdSchema = z.strictObject({
  id: objectIdSchema,
});

// Student ID
export const attendanceStudentIdSchema = z.strictObject({
  studentId: objectIdSchema,
});

// Subject ID
export const attendanceSubjectIdSchema = z.strictObject({
  subjectId: objectIdSchema,
});

// Reusable date-range validation
const dateRangeSchema = z.strictObject({
  fromDate: dateSchema.optional(),
  toDate: dateSchema.optional(),
});

// Get attendance query
export const attendanceQuerySchema = dateRangeSchema
  .extend({
    page: z.coerce.number()
      .int()
      .min(1)
      .default(1),

    limit: z.coerce.number()
      .int()
      .min(1)
      .max(100)
      .default(10),

    studentId: objectIdSchema.optional(),

    subjectId: objectIdSchema.optional(),

    status: z.enum(AttendanceStatus).optional(),

    sortBy: z.enum([
      'date',
      'status',
      'createdAt',
      'updatedAt',
    ]).default('date'),

    sortOrder: z.enum([
      'asc',
      'desc',
    ]).default('desc'),
  })
  .refine(
    (data) =>
      !data.fromDate ||
      !data.toDate ||
      data.fromDate <= data.toDate,
    {
      message: 'fromDate cannot be greater than toDate',
      path: ['toDate'],
    }
  );

// Attendance summary query
export const attendanceSummaryQuerySchema =
  dateRangeSchema
    .extend({
      subjectId: objectIdSchema.optional(),
    })
    .refine(
      (data) =>
        !data.fromDate ||
        !data.toDate ||
        data.fromDate <= data.toDate,
      {
        message: 'fromDate cannot be greater than toDate',
        path: ['toDate'],
      }
    );

// TypeScript types
export type CreateAttendanceInput =
  z.infer<typeof createAttendanceSchema>;

export type UpdateAttendanceInput =
  z.infer<typeof updateAttendanceSchema>;

export type AttendanceQueryInput =
  z.infer<typeof attendanceQuerySchema>;

export type AttendanceSummaryQueryInput =
  z.infer<typeof attendanceSummaryQuerySchema>;