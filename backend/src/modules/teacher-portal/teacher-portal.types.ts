import type { z } from 'zod';
import type { teacherCourseQuerySchema, teacherSubjectQuerySchema, teacherStudentQuerySchema, teacherEnrollmentQuerySchema } from './teacher-portal.validation.js';

export type TeacherCourseQuery = z.infer<typeof teacherCourseQuerySchema>;
export type TeacherSubjectQuery = z.infer<typeof teacherSubjectQuerySchema>;

export type TeacherStudentQuery = z.infer<typeof teacherStudentQuerySchema>;
export type TeacherEnrollmentQuery = z.infer<typeof teacherEnrollmentQuerySchema>;


export interface TeacherDashboardStatistics {
  totalCourses: number;
  totalSubjects: number;
  totalStudents: number;
  totalExams: number;
  scheduledExams: number;
  totalResults: number;
  attendancePercentage: number | null;
  passPercentage: number | null;
}

export interface TeacherDashboardResourceRow {
  id: string;
  name: string;
  course: string;
  description: string;
  status: string;
}

export interface TeacherDashboard {
  teacherId: string;
  teacherName: string;
  statistics: TeacherDashboardStatistics;
  courses: TeacherDashboardResourceRow[];
  upcomingExams: TeacherDashboardResourceRow[];
}