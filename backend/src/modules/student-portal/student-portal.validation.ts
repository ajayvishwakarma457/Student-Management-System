import { z } from 'zod';

export const studentProfileQuerySchema = z.strictObject({});

export const studentDashboardQuerySchema =
  z.strictObject({});

import { courseQuerySchema } from '../courses/course.validation.js';
import { subjectQuerySchema } from '../subjects/subject.validation.js';
import { enrollmentQuerySchema } from '../enrollments/enrollment.validation.js';

export const studentCourseQuerySchema = courseQuerySchema.omit({ teacherId: true });
export const studentSubjectQuerySchema = subjectQuerySchema;
export const studentEnrollmentQuerySchema = enrollmentQuerySchema.omit({ studentId: true });

import { attendanceQuerySchema, attendanceSummaryQuerySchema } from '../attendance/attendance.validation.js';

// Rebuild the strict schema to preserve date validation without omitting from a refined schema.
const { studentId: _studentId, ...attendanceFields } = attendanceQuerySchema.shape;
export const studentAttendanceQuerySchema = z.strictObject(attendanceFields).refine(
  data => !data.fromDate || !data.toDate || data.fromDate <= data.toDate,
  { message: 'fromDate cannot be greater than toDate', path: ['toDate'] }
);
export const studentAttendanceSummaryQuerySchema = attendanceSummaryQuerySchema;

import { examQuerySchema, upcomingExamQuerySchema } from '../exams/exam.validation.js';
export const studentExamQuerySchema = examQuerySchema;
export const studentUpcomingExamQuerySchema = upcomingExamQuerySchema.extend({ search: examQuerySchema.shape.search });

import { resultQuerySchema, reportCardQuerySchema } from '../results/result.validation.js';
export const studentResultQuerySchema = resultQuerySchema.omit({ studentId: true });
export const studentReportCardQuerySchema = reportCardQuerySchema;
