import type { z } from 'zod';
import type { teacherCourseQuerySchema, teacherSubjectQuerySchema } from './teacher-portal.validation.js';

export type TeacherCourseQuery = z.infer<typeof teacherCourseQuerySchema>;
export type TeacherSubjectQuery = z.infer<typeof teacherSubjectQuerySchema>;
