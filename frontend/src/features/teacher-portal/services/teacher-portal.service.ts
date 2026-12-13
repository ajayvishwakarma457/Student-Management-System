import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';
import { ApiError } from '../../../utils/api-error';

import { teacherRepository } from
  '../../../mocks/teacher.repository';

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
  TeacherDashboard,
  TeacherResource,
  TeacherResourceRow,
} from '../types/teacher-portal.types';

// Development-only identity mapping.
// Replace with backend-managed userId relationships.

const MOCK_TEACHER_IDENTITIES: Record<string, string> = {
  'mock-teacher-001': 'TCH001',
};

function getAuthenticatedTeacher() {
  const { user, status } = useAuthStore.getState();

  if (
    !env.IS_DEVELOPMENT ||
    !env.ENABLE_MOCK_AUTH ||
    status !== 'authenticated' ||
    user?.role !== ROLES.TEACHER
  ) {
    throw new ApiError(
      'Teacher access required.',
      'FORBIDDEN',
      403
    );
  }

  const teacherId =
    MOCK_TEACHER_IDENTITIES[user.id];

  const teacher = teacherRepository.teachers.find(
    (item) =>
      item.id === teacherId &&
      item.status === 'ACTIVE'
  );

  if (!teacher) {
    throw new ApiError(
      'No active teacher profile linked to this account.',
      'FORBIDDEN',
      403
    );
  }

  return teacher;
}

function getOwnedResources() {
  const teacher = getAuthenticatedTeacher();

  const courses = academicRepository.courses.filter(
    (course) => course.teacherId === teacher.id
  );

  const courseIds = new Set(
    courses.map((course) => course.id)
  );

  const subjects = academicRepository.subjects.filter(
    (subject) => courseIds.has(subject.courseId)
  );

  const subjectIds = new Set(
    subjects.map((subject) => subject.id)
  );

  const enrollments =
    enrollmentRepository.enrollments.filter(
      (enrollment) =>
        courseIds.has(enrollment.courseId)
    );

  const enrollmentMap = new Map(
    enrollments.map((item) => [item.id, item])
  );

  const studentIds = new Set(
    enrollments
      .filter((item) => item.status === 'ACTIVE')
      .map((item) => item.studentId)
  );

  const students = studentRepository.students.filter(
    (student) => studentIds.has(student.id)
  );

  const attendance =
    attendanceRepository.records.filter(
      (record) => {
        const enrollment =
          enrollmentMap.get(record.enrollmentId);

        const subject = subjects.find(
          (item) => item.id === record.subjectId
        );

        return Boolean(
          subject &&
          enrollment &&
          enrollment.studentId === record.studentId &&
          enrollment.courseId === subject.courseId
        );
      }
    );

  const exams = examRepository.exams.filter(
    (exam) => {
      const subject = subjects.find(
        (item) => item.id === exam.subjectId
      );

      return (
        courseIds.has(exam.courseId) &&
        subjectIds.has(exam.subjectId) &&
        subject?.courseId === exam.courseId
      );
    }
  );

  const examMap = new Map(
    exams.map((exam) => [exam.id, exam])
  );

  const results = resultRepository.results.filter(
    (result) => {
      const exam = examMap.get(result.examId);

      const enrollment =
        enrollmentMap.get(result.enrollmentId);

      return Boolean(
        exam &&
        enrollment &&
        enrollment.studentId === result.studentId &&
        enrollment.courseId === exam.courseId
      );
    }
  );

  return {
    teacher,
    courses,
    subjects,
    enrollments,
    students,
    attendance,
    exams,
    results,
  };
}

function getStudentName(id: string): string {
  const student = studentRepository.students.find(
    (item) => item.id === id
  );

  return student
    ? `${student.firstName} ${student.lastName}`
    : 'Unavailable student';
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
  resource: TeacherResource,
  data: ReturnType<typeof getOwnedResources>
): TeacherResourceRow[] {
  switch (resource) {
    case 'courses':
      return data.courses.map((course) => ({
        id: course.id,
        name: course.name,
        course: course.code,

        description: `${
          data.subjects.filter(
            (item) => item.courseId === course.id
          ).length
        } subjects`,

        status: course.status,
      }));

    case 'students':
      return data.enrollments
        .filter(
          (item) => item.status === 'ACTIVE'
        )
        .map((enrollment) => ({
          id: enrollment.id,

          name: getStudentName(
            enrollment.studentId
          ),

          course: getCourseName(
            enrollment.courseId
          ),

          description:
            `Enrolled: ${enrollment.enrollmentDate}`,

          status: enrollment.status,
        }));

    case 'attendance':
      return data.attendance.map((record) => ({
        id: record.id,

        name: getStudentName(record.studentId),

        course: getSubjectName(record.subjectId),

        description: record.date,

        status: record.status,
      }));

    case 'exams':
      return data.exams.map((exam) => ({
        id: exam.id,
        name: exam.name,

        course: getCourseName(exam.courseId),

        description:
          `${exam.examDate} · ${exam.startTime} IST`,

        status: exam.status,
      }));

    case 'results':
      return data.results.map((result) => {
        const exam = data.exams.find(
          (item) => item.id === result.examId
        );

        return {
          id: result.id,

          name: getStudentName(result.studentId),

          course: exam?.name ?? 'Unavailable exam',

          description:
            `${result.marksObtained}/${result.totalMarks}` +
            ` · ${result.percentage}% · Grade ${result.grade}`,

          status: result.status,
        };
      });
  }
}

export const teacherPortalService = {
  async getDashboard(): Promise<TeacherDashboard> {
    const data = getOwnedResources();

    const attended = data.attendance.filter(
      (item) =>
        item.status === 'PRESENT' ||
        item.status === 'LATE'
    ).length;

    const countedAttendance = data.attendance.filter(
      (item) => item.status !== 'EXCUSED'
    ).length;

    const passed = data.results.filter(
      (item) => item.status === 'PASS'
    ).length;

    const scheduled = data.exams.filter(
      (item) => item.status === 'SCHEDULED'
    );

    return {
      teacherId: data.teacher.id,

      teacherName:
        `${data.teacher.firstName} ${data.teacher.lastName}`,

      statistics: {
        totalCourses: data.courses.length,
        totalSubjects: data.subjects.length,
        totalStudents: data.students.length,
        totalExams: data.exams.length,
        scheduledExams: scheduled.length,
        totalResults: data.results.length,

        attendancePercentage:
          countedAttendance > 0
            ? Number(
                (
                  attended / countedAttendance * 100
                ).toFixed(2)
              )
            : null,

        passPercentage:
          data.results.length > 0
            ? Number(
                (
                  passed / data.results.length * 100
                ).toFixed(2)
              )
            : null,
      },

      courses: buildRows('courses', data),

      upcomingExams: buildRows('exams', data)
        .filter(
          (item) => item.status === 'SCHEDULED'
        ),
    };
  },

  async getResources(
    resource: TeacherResource
  ): Promise<TeacherResourceRow[]> {
    const data = getOwnedResources();

    return structuredClone(
      buildRows(resource, data)
    );
  },
};