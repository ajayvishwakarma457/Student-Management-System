import { resultService } from '../results/result.service.js';
import { assertTeacherOwnsExam } from '../../utils/resource-ownership.js';
import { calculateResult } from '../../utils/calculate-result.js';
import type { ResultQueryInput, CreateResultInput, UpdateResultInput } from '../results/result.validation.js';
import { examService } from '../exams/exam.service.js';
import { Result } from '../results/result.model.js';
import type { ExamQueryInput, CreateExamInput, UpdateExamInput } from '../exams/exam.validation.js';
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
  async getExams(user: AuthUser, query: ExamQueryInput) {
    let ids = await getTeacherSubjectIds(user);
    if (query.subjectId) {
      ids = ids.filter(id => id.toString() === query.subjectId!.toLowerCase());
      if (!ids.length) throw new ApiError(404, 'Resource not found');
    }
    return teacherPortalRepository.findExams(ids, query);
  },
  async createExam(user: AuthUser, data: CreateExamInput) {
    await assertTeacherOwnsSubject(user, data.subjectId);
    return examService.createExam(data);
  },
  async updateExam(user: AuthUser, id: string, data: UpdateExamInput) {
    const ids = await getTeacherSubjectIds(user);
    const existing = await teacherPortalRepository.findExam(id, ids);
    if (!existing) throw new ApiError(404, 'Resource not found');
    const total = data.totalMarks ?? existing.totalMarks;
    const passing = data.passingMarks ?? existing.passingMarks;
    if (!Number.isSafeInteger(total) || !Number.isSafeInteger(passing) || total < 1 || passing < 1 || passing > total) {
      throw new ApiError(400, 'Invalid examination marks');
    }
    const changed = total !== existing.totalMarks || passing !== existing.passingMarks ||
      (data.examDate !== undefined && data.examDate.getTime() !== existing.examDate.getTime());
    if (changed && await Result.exists({ examId: id })) {
      throw new ApiError(409, 'Cannot change exam marks or date after results have been recorded');
    }
    const updated = await teacherPortalRepository.updateExam(existing, ids, data);
    if (!updated) throw new ApiError(409, 'Exam changed concurrently. Please retry.');
    return updated;
  },
  async getResults(user: AuthUser, query: ResultQueryInput) {
    let ids = await teacherPortalRepository.findExamIds(await getTeacherSubjectIds(user));
    if (query.examId) {
      ids = ids.filter(id => id.toString() === query.examId!.toLowerCase());
      if (!ids.length) throw new ApiError(404, 'Resource not found');
    }
    return teacherPortalRepository.findResults(ids, query);
  },
  async createResult(user: AuthUser, data: CreateResultInput) {
    const exam = await assertTeacherOwnsExam(user, data.examId);
    const subject = await assertTeacherOwnsSubject(user, exam.subjectId.toString());
    const enrollment = await Enrollment.exists({ studentId: data.studentId, courseId: subject.courseId, status: { $in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] } });
    if (!enrollment) throw new ApiError(404, 'Resource not found');
    return resultService.createResult(data);
  },
  async updateResult(user: AuthUser, id: string, data: UpdateResultInput) {
    const ids = await teacherPortalRepository.findExamIds(await getTeacherSubjectIds(user));
    const existing = await teacherPortalRepository.findResult(id, ids);
    if (!existing) throw new ApiError(404, 'Resource not found');
    const exam = await assertTeacherOwnsExam(user, existing.examId.toString());
    const changes = data.obtainedMarks === undefined ? data : (() => {
      const calculated = calculateResult(data.obtainedMarks, exam.totalMarks, exam.passingMarks);
      return { ...data, grade: calculated.grade, status: calculated.status };
    })();
    const updated = await teacherPortalRepository.updateResult(existing, ids, changes);
    if (!updated) throw new ApiError(409, 'Result changed concurrently. Please retry.');
    return updated;
  },
};
