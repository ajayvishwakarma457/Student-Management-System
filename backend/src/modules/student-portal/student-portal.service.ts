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
import type {
  StudentDashboard,
  StudentDashboardResultRow,
} from './student-portal.types.js';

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
  async getDashboard(
  user: AuthUser
): Promise<StudentDashboard> {
  const student = await getStudentByUserId(user);

  const studentId = student._id;
  const now = new Date();

  const previewLimit = 10;

  const courseIds =
    await studentPortalRepository.findEligibleCourseIds(
      studentId
    );

  const [
    courseData,
    subjectData,
    attendance,
    upcomingExamData,
    reportCard,
  ] = await Promise.all([
    studentPortalRepository.findCourses(
      courseIds,
      {
        page: 1,
        limit: previewLimit,
        sortBy: 'name',
        sortOrder: 'asc',
      }
    ),

    studentPortalRepository.findSubjects(
      courseIds,
      {
        page: 1,
        limit: 1,
        sortBy: 'name',
        sortOrder: 'asc',
      }
    ),

    studentPortalRepository.findAttendanceSummary(
      studentId,
      {}
    ),

    studentPortalRepository.findExams(
      studentId,
      {
        page: 1,
        limit: previewLimit,
        fromDate: now,
        sortBy: 'examDate',
        sortOrder: 'asc',
      }
    ),

    studentPortalRepository.findReportCard(
      studentId,
      {}
    ),
  ]);

  const examSubjects =
    await studentPortalRepository.findDashboardExamSubjects(
      upcomingExamData.exams.map(
        exam => exam.subjectId
      )
    );

  const subjectNames = new Map(
    examSubjects.map(subject => [
      subject._id.toString(),
      subject.name,
    ])
  );

  return {
    studentId: studentId.toString(),

    studentName:
      `${student.firstName} ${student.lastName}`.trim(),

    statistics: {
      totalCourses:
        courseData.pagination.total,

      totalSubjects:
        subjectData.pagination.total,

      totalAttendance:
        attendance.total,

      attendancePercentage:
        attendance.attendancePercentage,

      upcomingExams:
        upcomingExamData.pagination.total,

      totalResults:
        reportCard.summary.totalExams,

      passedExams:
        reportCard.summary.passed,

      failedExams:
        reportCard.summary.failed,

      overallPercentage:
        reportCard.summary.percentage,
    },

    courses: courseData.courses.map(
      course => ({
        id: course._id.toString(),

        name: course.name,

        description:
          course.description ?? '',

        details: course.courseCode,

        status: course.status,
      })
    ),

    exams: upcomingExamData.exams.map(
      exam => ({
        id: exam._id.toString(),

        name: exam.name,

        description:
          subjectNames.get(
            exam.subjectId.toString()
          ) ?? 'Subject unavailable',

        details:
          `${exam.examDate.toLocaleString(
            'en-IN',
            {
              timeZone: 'Asia/Kolkata',
              dateStyle: 'medium',
              timeStyle: 'short',
            }
          )} IST`,

        status: 'SCHEDULED',
      })
    ),

    performance: reportCard.results
      .slice(-previewLimit)
      .map(
        (result: StudentDashboardResultRow) => ({
          name: result.exam.name,

          percentage:
            result.exam.totalMarks > 0
              ? Number(
                  (
                    result.obtainedMarks /
                    result.exam.totalMarks *
                    100
                  ).toFixed(2)
                )
              : 0,
        })
      ),
  };
},
};
