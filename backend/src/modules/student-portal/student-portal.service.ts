import { ScopeDeniedError } from '../../utils/security-audit.js';
import type { StudentResultQuery, StudentReportCardQuery } from './student-portal.types.js';
import type { StudentExamQuery, StudentUpcomingExamQuery } from './student-portal.types.js';
import type { StudentAttendanceQuery, StudentAttendanceSummaryQuery } from './student-portal.types.js';
import type { StudentCourseQuery, StudentSubjectQuery, StudentEnrollmentQuery } from './student-portal.types.js';
import type { AuthUser } from '../auth/auth.types.js';
import { getStudentByUserId } from '../../utils/resource-ownership.js';
import { ApiError } from '../../utils/api-error.js';
import { studentPortalRepository } from './student-portal.repository.js';
import type { StudentPortalProfile } from './student-portal.types.js';

export const studentPortalService = {
  async getProfile(user: AuthUser): Promise<StudentPortalProfile> {
    const student = await getStudentByUserId(user);
    return {
      _id: student._id,
      studentCode: student.studentCode,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      ...(student.phone !== undefined ? { phone: student.phone } : {}),
      admissionDate: student.admissionDate,
      status: student.status,
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
    };
  },

  async getDetailedProfile(user: AuthUser) {
    const student = await getStudentByUserId(user);
    const profile = await studentPortalRepository.findDetailedProfile(student._id);
    if (!profile) throw new ApiError(404, 'Student profile not found');
    return profile;
  },
  async getCourses(user: AuthUser, query: StudentCourseQuery) {
    const student = await getStudentByUserId(user);
    const ids = await studentPortalRepository.findEligibleCourseIds(student._id);
    return studentPortalRepository.findCourses(ids, query);
  },
  async getSubjects(user: AuthUser, query: StudentSubjectQuery) {
    const student = await getStudentByUserId(user);
    let ids = await studentPortalRepository.findEligibleCourseIds(student._id);
    if (query.courseId) {
      ids = ids.filter(id => id.toString() === query.courseId?.toLowerCase());
      if (!ids.length) throw new ScopeDeniedError();
    }
    return studentPortalRepository.findSubjects(ids, query);
  },
  async getEnrollments(user: AuthUser, query: StudentEnrollmentQuery) {
    const student = await getStudentByUserId(user);
    return studentPortalRepository.findEnrollments(student._id, query);
  },

  async getAttendance(user: AuthUser, query: StudentAttendanceQuery) {
    const student = await getStudentByUserId(user);
    return studentPortalRepository.findAttendance(student._id, query);
  },
  async getAttendanceSummary(user: AuthUser, query: StudentAttendanceSummaryQuery) {
    const student = await getStudentByUserId(user);
    return studentPortalRepository.findAttendanceSummary(student._id, query);
  },
  async getExams(user: AuthUser, query: StudentExamQuery) {
    const student = await getStudentByUserId(user);
    return studentPortalRepository.findExams(student._id, query);
  },
  async getUpcomingExams(user: AuthUser, query: StudentUpcomingExamQuery) {
    const student = await getStudentByUserId(user);
    return studentPortalRepository.findExams(student._id, {
      ...query, fromDate: new Date(), sortBy: 'examDate', sortOrder: 'asc',
    });
  },
  async getResults(user: AuthUser, query: StudentResultQuery) {
    const student = await getStudentByUserId(user);
    return studentPortalRepository.findResults(student._id, query);
  },
  async getReportCard(user: AuthUser, query: StudentReportCardQuery) {
    const student = await getStudentByUserId(user);
    const reportCard = await studentPortalRepository.findReportCard(student._id, query);
    return { student: { _id: student._id, studentCode: student.studentCode, firstName: student.firstName, lastName: student.lastName, status: student.status }, reportCard };
  },
};
