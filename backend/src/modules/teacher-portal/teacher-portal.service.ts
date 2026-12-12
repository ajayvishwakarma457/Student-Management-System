import { ScopeDeniedError } from '../../utils/security-audit.js';
import { resultService } from '../results/result.service.js';
import type { ResultQueryInput, CreateResultInput, UpdateResultInput } from '../results/result.validation.js';
import { examService } from '../exams/exam.service.js';
import type { ExamQueryInput, CreateExamInput, UpdateExamInput } from '../exams/exam.validation.js';
import { getTeacherSubjectIds } from '../../utils/resource-ownership.js';
import { attendanceService } from '../attendance/attendance.service.js';
import type { AttendanceQueryInput, CreateAttendanceInput, UpdateAttendanceInput } from '../attendance/attendance.validation.js';
import type { AuthUser } from '../auth/auth.types.js';
import { getTeacherByUserId, getTeacherCourseIds } from '../../utils/resource-ownership.js';
import { teacherPortalRepository } from './teacher-portal.repository.js';
import type { TeacherCourseQuery, TeacherSubjectQuery, TeacherStudentQuery, TeacherEnrollmentQuery } from './teacher-portal.types.js';

async function scopedCourses(user: AuthUser, courseId?: string) {
  const ids = await getTeacherCourseIds(user);
  if (!courseId) return ids;
  const scoped = ids.filter(id => id.toString() === courseId.toLowerCase());
  if (!scoped.length) throw new ScopeDeniedError();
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
      if (!ids.length) throw new ScopeDeniedError();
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
      if (!ids.length) throw new ScopeDeniedError();
    }
    return teacherPortalRepository.findAttendance(ids, query);
  },
  async createAttendance(user: AuthUser, data: CreateAttendanceInput, requestId: string | null) {
    return attendanceService.createAttendance(data, { actor: user, requestId });
  },
  async updateAttendance(user: AuthUser, id: string, data: UpdateAttendanceInput, requestId: string | null) {
    return attendanceService.updateAttendance(id, data, { actor: user, requestId });
  },
  async getExams(user: AuthUser, query: ExamQueryInput) {
    let ids = await getTeacherSubjectIds(user);
    if (query.subjectId) {
      ids = ids.filter(id => id.toString() === query.subjectId!.toLowerCase());
      if (!ids.length) throw new ScopeDeniedError();
    }
    return teacherPortalRepository.findExams(ids, query);
  },
  async createExam(user: AuthUser, data: CreateExamInput, requestId: string | null) {
    return examService.createExam(data, { actor: user, requestId });
  },
  async updateExam(user: AuthUser, id: string, data: UpdateExamInput, requestId: string | null) {
    return examService.updateExam(id, data, { actor: user, requestId });
  },
  async getResults(user: AuthUser, query: ResultQueryInput) {
    let ids = await teacherPortalRepository.findExamIds(await getTeacherSubjectIds(user));
    if (query.examId) {
      ids = ids.filter(id => id.toString() === query.examId!.toLowerCase());
      if (!ids.length) throw new ScopeDeniedError();
    }
    return teacherPortalRepository.findResults(ids, query);
  },
  async createResult(user: AuthUser, data: CreateResultInput, requestId: string | null) {
    return resultService.createResult(data, { actor: user, requestId });
  },
  async updateResult(user: AuthUser, id: string, data: UpdateResultInput, requestId: string | null) {
    return resultService.updateResult(id, data, { actor: user, requestId });
  },
};
