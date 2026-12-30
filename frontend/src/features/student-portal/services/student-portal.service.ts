import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';
import { ApiError } from '../../../utils/api-error';



import { studentRepository } from
  '../../../mocks/student.repository';

import { academicRepository } from
  '../../../mocks/academic.repository';

import { enrollmentRepository } from
  '../../../mocks/enrollment.repository';

import { attendanceRepository } from
  '../../../mocks/attendance.repository';

import { examRepository } from
  '../../../mocks/exam.repository';

import { resultRepository } from
  '../../../mocks/result.repository';

import type {
  StudentDashboard,
  StudentResource,
  StudentResourceRow,
  StudentPortalProfile,
  StudentCoursesData,
  StudentCoursesResponse,
  StudentCoursesQueryParams,
  StudentExamsData,
  StudentExamsResponse,
  StudentExamsQueryParams,
  StudentResultsData,
  StudentResultsResponse,
  StudentResultsQueryParams,
  StudentReportCardData,
  StudentReportCardResponse,
  StudentReportCardQueryParams,
  StudentAttendanceData,
  StudentAttendanceResponse,
  StudentAttendanceQueryParams,
  StudentBasicProfile,
  StudentBasicProfileResponse,
  StudentDetailedProfile,
  StudentDetailedProfileResponse,
} from '../types/student-portal.types';

import type {
  StudentReportCard,
  ReportCardItem,
} from '../../results/types/result.types';

import { apiService } from '../../../services/api.service';

import type { ApiResponse } from '../../../types/api.types';





// Development-only identity mapping.
const MOCK_STUDENT_IDENTITIES: Record<string, string> = {
  'mock-student-001': 'ST001',
};

function getAuthenticatedStudent() {
  const { user, status } = useAuthStore.getState();

  if (
    !env.IS_DEVELOPMENT ||
    !env.ENABLE_MOCK_AUTH ||
    status !== 'authenticated' ||
    user?.role !== ROLES.STUDENT
  ) {
    throw new ApiError(
      'Student access required.',
      'FORBIDDEN',
      403
    );
  }

  const studentId =
    MOCK_STUDENT_IDENTITIES[user.id];

  const student = studentRepository.students.find(
    (item) =>
      item.id === studentId &&
      item.status === 'ACTIVE'
  );

  if (!student) {
    throw new ApiError(
      'No active student profile linked to this account.',
      'FORBIDDEN',
      403
    );
  }

  return student;
}

function getOwnedResources() {
  const student = getAuthenticatedStudent();

  const enrollments =
    enrollmentRepository.enrollments.filter(
      (item) => item.studentId === student.id
    );

  const activeEnrollments = enrollments.filter(
    (item) => item.status === 'ACTIVE'
  );

  const enrollmentMap = new Map(
    enrollments.map((item) => [item.id, item])
  );

  const courseIds = new Set(
    activeEnrollments.map(
      (item) => item.courseId
    )
  );

  const courses = academicRepository.courses.filter(
    (item) => courseIds.has(item.id)
  );

  const subjects = academicRepository.subjects.filter(
    (item) => courseIds.has(item.courseId)
  );

  const attendance =
    attendanceRepository.records.filter(
      (record) => {
        const enrollment =
          enrollmentMap.get(record.enrollmentId);

        const subject =
          academicRepository.subjects.find(
            (item) => item.id === record.subjectId
          );

        return (
          record.studentId === student.id &&
          Boolean(
            enrollment &&
            subject &&
            enrollment.courseId === subject.courseId
          )
        );
      }
    );

  const exams = examRepository.exams.filter(
    (exam) => {
      const subject = subjects.find(
        (item) => item.id === exam.subjectId
      );

      return (
        exam.status !== 'CANCELLED' &&
        subject?.courseId === exam.courseId &&
        activeEnrollments.some(
          (enrollment) =>
            enrollment.courseId === exam.courseId &&
            enrollment.enrollmentDate <= exam.examDate
        )
      );
    }
  );

  const results = resultRepository.results.filter(
    (result) => {
      const enrollment =
        enrollmentMap.get(result.enrollmentId);

      const exam = examRepository.exams.find(
        (item) => item.id === result.examId
      );

      return (
        result.studentId === student.id &&
        Boolean(
          enrollment &&
          exam &&
          enrollment.courseId === exam.courseId
        )
      );
    }
  );

  return {
    student,
    enrollments,
    courses,
    subjects,
    attendance,
    exams,
    results,
  };
}

function getCourseName(id: string): string {
  return academicRepository.courses.find(
    (item) => item.id === id
  )?.name ?? 'Unavailable course';
}

function getSubjectName(id: string): string {
  return academicRepository.subjects.find(
    (item) => item.id === id
  )?.name ?? 'Unavailable subject';
}

function buildRows(
  resource: StudentResource,
  data: ReturnType<typeof getOwnedResources>
): StudentResourceRow[] {
  switch (resource) {
    case 'courses':
      return data.enrollments.map((enrollment) => ({
        id: enrollment.id,

        name: getCourseName(
          enrollment.courseId
        ),

        description:
          `Enrolled: ${enrollment.enrollmentDate}`,

        details: `${academicRepository.subjects.filter(
          (subject) =>
            subject.courseId === enrollment.courseId
        ).length
          } subjects`,

        status: enrollment.status,
      }));

    case 'attendance':
      return data.attendance.map((record) => ({
        id: record.id,

        name: getSubjectName(record.subjectId),

        description: record.date,

        details: 'Attendance record',

        status: record.status,
      }));

    case 'exams':
      return data.exams.map((exam) => ({
        id: exam.id,

        name: exam.name,

        description:
          getSubjectName(exam.subjectId),

        details:
          `${exam.examDate} · ${exam.startTime} IST`,

        status: exam.status,
      }));

    case 'results':
      return data.results.map((result) => {
        const exam = examRepository.exams.find(
          (item) => item.id === result.examId
        );

        return {
          id: result.id,

          name: exam?.name ?? 'Unavailable exam',

          description:
            `${result.marksObtained}/${result.totalMarks}`,

          details:
            `${result.percentage}% · Grade ${result.grade}`,

          status: result.status,
        };
      });
  }
}

export const studentPortalService = {
  async getDashboard(
    signal?: AbortSignal
  ): Promise<StudentDashboard> {
    const response = await apiService.get<
      ApiResponse<StudentDashboard>
    >('/student/dashboard', {
      signal,
    });

    return response.data;
  },

  async getCourses(
    params: StudentCoursesQueryParams = {},
    signal?: AbortSignal
  ): Promise<StudentCoursesData> {
    const response =
      await apiService.get<StudentCoursesResponse>(
        '/student/courses',
        {
          params,
          signal,
        }
      );

    return response.data;
  },

  async getAttendance(
    params: StudentAttendanceQueryParams = {},
    signal?: AbortSignal
  ): Promise<StudentAttendanceData> {
    const response =
      await apiService.get<StudentAttendanceResponse>(
        '/student/attendance',
        { params, signal }
      );

    return response.data;
  },

  async getExams(
    params: StudentExamsQueryParams = {},
    signal?: AbortSignal
  ): Promise<StudentExamsData> {
    const response = await apiService.get<StudentExamsResponse>(
      '/student/exams',
      { params, signal }
    );

    return response.data;
  },

  async getResults(
    params: StudentResultsQueryParams = {},
    signal?: AbortSignal
  ): Promise<StudentResultsData> {
    const response =
      await apiService.get<StudentResultsResponse>(
        '/student/results',
        {
          params,
          signal,
        }
      );

    return response.data;
  },

  async getReportCardData(
    params: StudentReportCardQueryParams = {},
    signal?: AbortSignal
  ): Promise<StudentReportCardData> {
    const response =
      await apiService.get<StudentReportCardResponse>(
        '/student/report-card',
        {
          params,
          signal,
        }
      );

    return response.data;
  },

  async getResources(
    resource: StudentResource
  ): Promise<StudentResourceRow[]> {
    const data = getOwnedResources();

    return structuredClone(
      buildRows(resource, data)
    );
  },

  async getProfile(): Promise<StudentPortalProfile> {
    const student = getAuthenticatedStudent();

    const user = useAuthStore.getState().user;

    return {
      id: student.id,

      name:
        `${student.firstName} ${student.lastName}`,

      rollNumber: student.rollNumber,

      email: user?.email ?? '',

      status: student.status,
    };
  },

  async getReportCard(): Promise<StudentReportCard> {
    const data = getOwnedResources();

    const items: ReportCardItem[] =
      data.results.map((result) => {
        const exam = examRepository.exams.find(
          (item) => item.id === result.examId
        );

        return {
          ...result,

          examName:
            exam?.name ?? 'Unavailable exam',

          subjectName: exam
            ? getSubjectName(exam.subjectId)
            : 'Unavailable subject',

          examDate: exam?.examDate ?? '',
        };
      });

    const totalMarks = items.reduce(
      (sum, item) => sum + item.totalMarks,
      0
    );

    const marksObtained = items.reduce(
      (sum, item) => sum + item.marksObtained,
      0
    );

    const passedExams = items.filter(
      (item) => item.status === 'PASS'
    ).length;

    const failedExams = items.filter(
      (item) => item.status === 'FAIL'
    ).length;

    return {
      studentId: data.student.id,

      studentName:
        `${data.student.firstName} ${data.student.lastName}`,

      rollNumber: data.student.rollNumber,

      items,
      totalMarks,
      marksObtained,
      passedExams,
      failedExams,

      percentage:
        totalMarks > 0
          ? Number(
            (
              marksObtained / totalMarks * 100
            ).toFixed(2)
          )
          : null,

      status:
        items.length === 0
          ? 'PENDING'
          : failedExams > 0
            ? 'FAIL'
            : 'PASS',
    };
  },

  async getBasicProfile(
    signal?: AbortSignal
  ): Promise<StudentBasicProfile> {
    const response =
      await apiService.get<StudentBasicProfileResponse>(
        '/student/profile',
        {
          signal,
        }
      );

    return response.data;
  },

  async getDetailedProfile(
  signal?: AbortSignal
): Promise<StudentDetailedProfile | null> {
  try {
    const response =
      await apiService.get<StudentDetailedProfileResponse>(
        '/student/student-profile',
        {
          signal,
        }
      );

    return response.data;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.statusCode === 404
    ) {
      return null;
    }

    throw error;
  }
},
};