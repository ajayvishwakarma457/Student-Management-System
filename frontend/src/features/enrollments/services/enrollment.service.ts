import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { ROLES } from '../../../constants/roles';
import { ApiError } from '../../../utils/api-error';

import { studentRepository } from
  '../../../mocks/student.repository';

import { academicRepository } from
  '../../../mocks/academic.repository';

import { enrollmentRepository as db } from
  '../../../mocks/enrollment.repository';

import {
  enrollmentSchema,
  updateEnrollmentSchema,
  enrollmentStatusSchema,
} from '../schemas/enrollment.schema';

import { attendanceRepository } from
  '../../../mocks/attendance.repository';


import { resultRepository } from
  '../../../mocks/result.repository';

import { examRepository } from
  '../../../mocks/exam.repository';


import type {
  Enrollment,
  EnrollmentDetails,
  EnrollmentFilters,
  EnrollmentListResponse,
  EnrollmentOptions,
  EnrollmentStatus,
  CreateEnrollmentInput,
  UpdateEnrollmentInput,
} from '../types/enrollment.types';

function ensureAdmin() {
  const { user, status } = useAuthStore.getState();

  if (
    !env.IS_DEVELOPMENT ||
    !env.ENABLE_MOCK_AUTH ||
    status !== 'authenticated' ||
    user?.role !== ROLES.ADMIN
  ) {
    throw new ApiError(
      'Access denied.',
      'FORBIDDEN',
      403
    );
  }
}

function findEnrollment(id: string): Enrollment {
  const enrollment = db.enrollments.find(
    (item) => item.id === id
  );

  if (!enrollment) {
    throw new ApiError(
      'Enrollment not found.',
      'NOT_FOUND',
      404
    );
  }

  return enrollment;
}

function ensureReferences(
  studentId: string,
  courseId: string
) {
  const student = studentRepository.students.find(
    (item) => item.id === studentId
  );

  const course = academicRepository.courses.find(
    (item) => item.id === courseId
  );

  if (!student || !course) {
    throw new ApiError(
      'Student or course not found.',
      'NOT_FOUND',
      404
    );
  }

  if (
    student.status !== 'ACTIVE' ||
    course.status !== 'ACTIVE'
  ) {
    throw new ApiError(
      'Student and course must both be active.',
      'CONFLICT',
      409
    );
  }
}

function ensureUnique(
  studentId: string,
  courseId: string
) {
  const exists = db.enrollments.some(
    (item) =>
      item.studentId === studentId &&
      item.courseId === courseId
  );

  if (exists) {
    throw new ApiError(
      'Student is already registered for this course.',
      'CONFLICT',
      409
    );
  }
}

function populate(
  enrollment: Enrollment
): EnrollmentDetails {
  const student = studentRepository.students.find(
    (item) => item.id === enrollment.studentId
  );

  const course = academicRepository.courses.find(
    (item) => item.id === enrollment.courseId
  );

  return {
    ...enrollment,

    studentName: student
      ? `${student.firstName} ${student.lastName}`
      : 'Unavailable student',

    rollNumber: student?.rollNumber ?? '-',

    courseName: course?.name ?? 'Unavailable course',

    courseCode: course?.code ?? '-',
  };
}

export const enrollmentService = {
  async getEnrollments(
    filters: EnrollmentFilters
  ): Promise<EnrollmentListResponse> {
    ensureAdmin();

    const search = filters.search
      .trim()
      .toLowerCase();

    const records = db.enrollments
      .map(populate)
      .filter((item) => {
        const matchesSearch = [
          item.studentName,
          item.rollNumber,
          item.courseName,
          item.courseCode,
        ].some((value) =>
          value.toLowerCase().includes(search)
        );

        const matchesStudent =
          !filters.studentId ||
          item.studentId === filters.studentId;

        const matchesCourse =
          !filters.courseId ||
          item.courseId === filters.courseId;

        const matchesStatus =
          filters.status === 'ALL' ||
          item.status === filters.status;

        return (
          matchesSearch &&
          matchesStudent &&
          matchesCourse &&
          matchesStatus
        );
      })
      .sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );

    const total = records.length;

    const limit = Math.min(
      100,
      Math.max(1, Math.trunc(filters.limit) || 10)
    );

    const totalPages = Math.max(
      1,
      Math.ceil(total / limit)
    );

    const page = Math.min(
      totalPages,
      Math.max(1, Math.trunc(filters.page) || 1)
    );

    const start = (page - 1) * limit;

    return {
      items: structuredClone(
        records.slice(start, start + limit)
      ),

      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  },

  async getEnrollment(
    id: string
  ): Promise<EnrollmentDetails> {
    ensureAdmin();

    return structuredClone(
      populate(findEnrollment(id))
    );
  },

  async getOptions(): Promise<EnrollmentOptions> {
    ensureAdmin();

    return {
      students: studentRepository.students.map(
        (student) => ({
          id: student.id,

          name:
            `${student.firstName} ${student.lastName}` +
            ` (${student.rollNumber})`,

          status: student.status,
        })
      ),

      courses: academicRepository.courses.map(
        (course) => ({
          id: course.id,
          name: `${course.name} (${course.code})`,
          status: course.status,
        })
      ),
    };
  },

  async createEnrollment(
    input: CreateEnrollmentInput
  ): Promise<EnrollmentDetails> {
    ensureAdmin();

    const data = enrollmentSchema.parse(input);

    ensureReferences(
      data.studentId,
      data.courseId
    );

    ensureUnique(
      data.studentId,
      data.courseId
    );

    const now = new Date().toISOString();

    const enrollment: Enrollment = {
      id: crypto.randomUUID(),
      ...data,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };

    db.enrollments.push(enrollment);

    return structuredClone(populate(enrollment));
  },

  async updateEnrollment(
    id: string,
    input: UpdateEnrollmentInput
  ): Promise<EnrollmentDetails> {
    ensureAdmin();

    const enrollment = findEnrollment(id);

    const data = updateEnrollmentSchema.parse(input);

    if (enrollment.status !== 'ACTIVE') {
      throw new ApiError(
        'Only active enrollments can be edited.',
        'CONFLICT',
        409
      );
    }


    const invalidAttendanceDate =
      attendanceRepository.records.some(
        (record) =>
          record.enrollmentId === id &&
          record.date < data.enrollmentDate
      );

    if (invalidAttendanceDate) {
      throw new ApiError(
        'Enrollment date cannot be later than existing attendance.',
        'CONFLICT',
        409
      );
    }

    const invalidResultDate =
      resultRepository.results.some((result) => {
        if (result.enrollmentId !== id) {
          return false;
        }

        const exam = examRepository.exams.find(
          (item) => item.id === result.examId
        );

        return !exam ||
          exam.examDate < data.enrollmentDate;
      });

    if (invalidResultDate) {
      throw new ApiError(
        'Enrollment date conflicts with existing results.',
        'CONFLICT',
        409
      );
    }


    Object.assign(enrollment, data, {
      updatedAt: new Date().toISOString(),
    });

    return structuredClone(populate(enrollment));
  },

  async updateStatus(
    id: string,
    status: EnrollmentStatus
  ): Promise<EnrollmentDetails> {
    ensureAdmin();

    const nextStatus =
      enrollmentStatusSchema.parse(status);

    const enrollment = findEnrollment(id);

    if (
      enrollment.status !== 'ACTIVE' ||
      nextStatus === 'ACTIVE'
    ) {
      throw new ApiError(
        'Invalid enrollment status transition.',
        'CONFLICT',
        409
      );
    }

    enrollment.status = nextStatus;
    enrollment.updatedAt = new Date().toISOString();

    return structuredClone(populate(enrollment));
  },

  async deleteEnrollment(
    id: string
  ): Promise<void> {
    ensureAdmin();

    findEnrollment(id);

    const hasAttendance =
      attendanceRepository.records.some(
        (record) => record.enrollmentId === id
      );

    if (hasAttendance) {
      throw new ApiError(
        'Cannot delete an enrollment with attendance records.',
        'CONFLICT',
        409
      );
    }

    if (
      resultRepository.results.some(
        (result) => result.enrollmentId === id
      )
    ) {
      throw new ApiError(
        'Cannot delete an enrollment with existing results.',
        'CONFLICT',
        409
      );
    }

    db.enrollments = db.enrollments.filter(
      (item) => item.id !== id
    );
  },


};