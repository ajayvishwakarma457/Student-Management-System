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
import type {
  TeacherDashboard,
} from './teacher-portal.types.js';

async function scopedCourses(user: AuthUser, courseId?: string) {
  const ids = await getTeacherCourseIds(user);
  if (!courseId) return ids;
  const scoped = ids.filter(id => id.toString() === courseId.toLowerCase());
  if (!scoped.length) throw new ScopeDeniedError();
  return scoped;
}

function calculatePercentage(
  numerator: number,
  denominator: number
): number | null {
  if (denominator === 0) {
    return null;
  }

  return Number(
    ((numerator / denominator) * 100).toFixed(2)
  );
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
  async getDashboard(
  user: AuthUser
): Promise<TeacherDashboard> {
  // 1. Resolve authenticated teacher profile
  const teacher = await getTeacherByUserId(user);

  // 2. Retrieve teacher-specific dashboard data
  const data =
    await teacherPortalRepository.getDashboardData(
      teacher._id,
      new Date()
    );

  // 3. Create lookup maps
  const courseMap = new Map(
    data.courses.map((course) => [
      course._id.toString(),
      course,
    ])
  );

  const subjectMap = new Map(
    data.subjects.map((subject) => [
      subject._id.toString(),
      subject,
    ])
  );

  // 4. Count subjects per course
  const subjectCountMap = new Map<string, number>();

  for (const subject of data.subjects) {
    const courseId = subject.courseId.toString();

    subjectCountMap.set(
      courseId,
      (subjectCountMap.get(courseId) ?? 0) + 1
    );
  }

  // 5. Format examination dates
  const dateFormatter = new Intl.DateTimeFormat(
    'en-IN',
    {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }
  );

  // 6. Prepare dashboard response
  return {
    teacherId: teacher._id.toString(),

    teacherName:
      `${teacher.firstName} ${teacher.lastName}`,

    statistics: {
      totalCourses: data.totalCourses,
      totalSubjects: data.totalSubjects,
      totalStudents: data.totalStudents,
      totalExams: data.totalExams,
      scheduledExams: data.scheduledExams,
      totalResults: data.totalResults,

      attendancePercentage: calculatePercentage(
        data.attendedRecords,
        data.totalAttendance
      ),

      passPercentage: calculatePercentage(
        data.passedResults,
        data.totalResults
      ),
    },

    courses: data.courses.map((course) => ({
      id: course._id.toString(),
      name: course.name,
      course: course.courseCode,

      description: `${
        subjectCountMap.get(
          course._id.toString()
        ) ?? 0
      } subjects`,

      status: course.status,
    })),

    upcomingExams: data.upcomingExams.map(
      (exam) => {
        const subject = subjectMap.get(
          exam.subjectId.toString()
        );

        const course = subject
          ? courseMap.get(
              subject.courseId.toString()
            )
          : undefined;

        return {
          id: exam._id.toString(),
          name: exam.name,

          course:
            course?.name ?? 'Unavailable course',

          description:
            `${dateFormatter.format(exam.examDate)} IST`,

          status: 'SCHEDULED',
        };
      }
    ),
  };
},
};
