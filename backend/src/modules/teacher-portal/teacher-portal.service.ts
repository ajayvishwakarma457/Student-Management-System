import type { AuthUser } from '../auth/auth.types.js';
import { getTeacherByUserId, getTeacherCourseIds } from '../../utils/resource-ownership.js';
import { ApiError } from '../../utils/api-error.js';
import { teacherPortalRepository } from './teacher-portal.repository.js';
import type { TeacherCourseQuery, TeacherSubjectQuery, TeacherStudentQuery, TeacherEnrollmentQuery } from './teacher-portal.types.js';

async function scopedCourses(user: AuthUser, courseId?: string) {
  const ids = await getTeacherCourseIds(user);
  if (!courseId) return ids;
  const scoped = ids.filter(id => id.toString() === courseId.toLowerCase());
  if (!scoped.length) throw new ApiError(404, 'Resource not found');
  return scoped;
}

export const teacherPortalService = {
  getProfile(user: AuthUser) {
    return getTeacherByUserId(user);
  },
  async getCourses(user: AuthUser, query: TeacherCourseQuery) {
    const teacher = await getTeacherByUserId(user);
    return teacherPortalRepository.findCourses(teacher._id.toString(), query);
  },
  async getSubjects(user: AuthUser, query: TeacherSubjectQuery) {
    let ids = await getTeacherCourseIds(user);
    if (query.courseId) {
      ids = ids.filter(id => id.toString() === query.courseId!.toLowerCase());
      if (!ids.length) throw new ApiError(404, 'Resource not found');
    }
    return teacherPortalRepository.findSubjects(ids, query);
  },
  async getStudents(user: AuthUser, query: TeacherStudentQuery) {
    return teacherPortalRepository.findStudents(await scopedCourses(user, query.courseId), query);
  },
  async getEnrollments(user: AuthUser, query: TeacherEnrollmentQuery) {
    return teacherPortalRepository.findEnrollments(await scopedCourses(user, query.courseId), query);
  },
};
