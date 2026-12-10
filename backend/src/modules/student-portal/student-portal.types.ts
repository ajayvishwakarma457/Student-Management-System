import type { IStudent } from '../students/student.types.js';
import type { IStudentProfile } from '../student-profiles/student-profile.types.js';

export type StudentPortalProfile = Pick<IStudent,
  '_id' | 'studentCode' | 'firstName' | 'lastName' | 'email' | 'phone' |
  'admissionDate' | 'status' | 'createdAt' | 'updatedAt'>;

export type StudentPortalDetailedProfile = Pick<IStudentProfile,
  '_id' | 'studentId' | 'dateOfBirth' | 'gender' | 'address' |
  'guardianName' | 'guardianPhone' | 'profileImage' | 'createdAt' | 'updatedAt'>;

import type { z } from 'zod';
import type { studentCourseQuerySchema, studentSubjectQuerySchema, studentEnrollmentQuerySchema } from './student-portal.validation.js';
export type StudentCourseQuery = z.infer<typeof studentCourseQuerySchema>;
export type StudentSubjectQuery = z.infer<typeof studentSubjectQuerySchema>;
export type StudentEnrollmentQuery = z.infer<typeof studentEnrollmentQuerySchema>;

import type { studentAttendanceQuerySchema, studentAttendanceSummaryQuerySchema } from './student-portal.validation.js';
export type StudentAttendanceQuery = z.infer<typeof studentAttendanceQuerySchema>;
export type StudentAttendanceSummaryQuery = z.infer<typeof studentAttendanceSummaryQuerySchema>;

import type { studentExamQuerySchema, studentUpcomingExamQuerySchema } from './student-portal.validation.js';
export type StudentExamQuery = z.infer<typeof studentExamQuerySchema>;
export type StudentUpcomingExamQuery = z.infer<typeof studentUpcomingExamQuerySchema>;

import type { studentResultQuerySchema, studentReportCardQuerySchema } from './student-portal.validation.js';
export type StudentResultQuery = z.infer<typeof studentResultQuerySchema>;
export type StudentReportCardQuery = z.infer<typeof studentReportCardQuerySchema>;
