import { z } from 'zod';

export const studentProfileQuerySchema = z.strictObject({});

import { courseQuerySchema } from '../courses/course.validation.js';
import { subjectQuerySchema } from '../subjects/subject.validation.js';
import { enrollmentQuerySchema } from '../enrollments/enrollment.validation.js';

export const studentCourseQuerySchema = courseQuerySchema.omit({ teacherId: true });
export const studentSubjectQuerySchema = subjectQuerySchema;
export const studentEnrollmentQuerySchema = enrollmentQuerySchema.omit({ studentId: true });
