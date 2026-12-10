import { getTeacherSubjectIds, assertTeacherOwnsSubject } from '../../utils/resource-ownership.js';
import { Enrollment } from '../enrollments/enrollment.model.js';
import { EnrollmentStatus } from '../enrollments/enrollment.types.js';
import { attendanceService } from '../attendance/attendance.service.js';
import type { AttendanceQueryInput, CreateAttendanceInput, UpdateAttendanceInput } from '../attendance/attendance.validation.js';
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
  async getAttendance(user: AuthUser, query: AttendanceQueryInput) {
    let ids = await getTeacherSubjectIds(user);
    if (query.subjectId) {
      ids = ids.filter(id => id.toString() === query.subjectId!.toLowerCase());
      if (!ids.length) throw new ApiError(404, 'Resource not found');
    }
    return teacherPortalRepository.findAttendance(ids, query);
  },
  async createAttendance(user: AuthUser, data: CreateAttendanceInput) {
    const subject = await assertTeacherOwnsSubject(user, data.subjectId);
    const enrollment = await Enrollment.exists({ studentId: data.studentId, courseId: subject.courseId, status: EnrollmentStatus.ACTIVE });
    if (!enrollment) throw new ApiError(404, 'Resource not found');
    return attendanceService.createAttendance(data);
  },
  async updateAttendance(user: AuthUser, id: string, data: UpdateAttendanceInput) {
    const ids = await getTeacherSubjectIds(user);
    const attendance = await teacherPortalRepository.updateAttendance(id, ids, data);
    if (!attendance) throw new ApiError(404, 'Resource not found');
    return attendance;
  },
};
