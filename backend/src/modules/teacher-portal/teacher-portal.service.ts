import type { AuthUser } from '../auth/auth.types.js';
import { getTeacherByUserId, getTeacherCourseIds } from '../../utils/resource-ownership.js';
import { ApiError } from '../../utils/api-error.js';
import { teacherPortalRepository } from './teacher-portal.repository.js';
import type { TeacherCourseQuery, TeacherSubjectQuery } from './teacher-portal.types.js';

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
};
