import type { StudentCourse, StudentCoursesData, StudentCoursesResponse } from '../../src/features/student-portal/types/student-portal.types';

export const sampleCourse: StudentCourse = {
  _id: 'course-1', courseCode: 'CRS001', name: 'Backend Development',
  description: 'Learn Node.js, MongoDB and TypeScript', teacherId: 'teacher-1',
  durationInMonths: 6, status: 'ACTIVE',
  createdAt: '2026-12-09T11:54:39.529Z', updatedAt: '2026-12-09T11:54:39.529Z',
};
export function coursesData(courses: StudentCourse[] = [sampleCourse], page = 1, limit = 10, total = courses.length): StudentCoursesData {
  const totalPages = Math.ceil(total / limit);
  return { courses, pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 } };
}
export function coursesResponse(data = coursesData()): StudentCoursesResponse {
  return { success: true, message: 'Resource retrieved successfully', data };
}
