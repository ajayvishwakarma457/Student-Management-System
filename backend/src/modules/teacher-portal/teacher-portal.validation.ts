import { courseQuerySchema } from '../courses/course.validation.js';
import { subjectQuerySchema } from '../subjects/subject.validation.js';

export const teacherCourseQuerySchema = courseQuerySchema.omit({ teacherId: true });
export const teacherSubjectQuerySchema = subjectQuerySchema;
