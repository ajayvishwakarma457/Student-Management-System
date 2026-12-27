import { courseQuerySchema } from '../courses/course.validation.js';
import { subjectQuerySchema } from '../subjects/subject.validation.js';
import { z } from 'zod';

export const teacherCourseQuerySchema = courseQuerySchema.omit({ teacherId: true });
export const teacherSubjectQuerySchema = subjectQuerySchema;

import { studentQuerySchema } from '../students/student.validation.js';
import { enrollmentQuerySchema } from '../enrollments/enrollment.validation.js';

export const teacherStudentQuerySchema = studentQuerySchema.extend({
  courseId: enrollmentQuerySchema.shape.courseId,
});
export const teacherEnrollmentQuerySchema = enrollmentQuerySchema;
export const teacherDashboardQuerySchema =
  z.object({}).strict();
