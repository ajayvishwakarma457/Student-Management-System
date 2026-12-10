import type { z } from 'zod';
import type { teacherCourseQuerySchema, teacherSubjectQuerySchema, teacherStudentQuerySchema, teacherEnrollmentQuerySchema } from './teacher-portal.validation.js';

export type TeacherCourseQuery = z.infer<typeof teacherCourseQuerySchema>;
export type TeacherSubjectQuery = z.infer<typeof teacherSubjectQuerySchema>;

export type TeacherStudentQuery = z.infer<typeof teacherStudentQuerySchema>;
export type TeacherEnrollmentQuery = z.infer<typeof teacherEnrollmentQuerySchema>;
