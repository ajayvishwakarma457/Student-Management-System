import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { ROLES } from '../../../constants/roles';
import { ApiError } from '../../../utils/api-error';

import { studentRepository as db } from
  '../../../mocks/student.repository';

import { studentSchema } from
  '../schemas/student.schema';

import { enrollmentRepository } from
  '../../../mocks/enrollment.repository';

import { attendanceRepository } from
  '../../../mocks/attendance.repository';


import { resultRepository } from
  '../../../mocks/result.repository';

import type {
  Student,
  StudentFilters,
  StudentListResponse,
  StudentStatus,
  CreateStudentInput,
  UpdateStudentInput,
} from '../types/student.types';

export function ensureStudentAdmin() {
  if (
    !env.IS_DEVELOPMENT ||
    !env.ENABLE_MOCK_AUTH ||
    useAuthStore.getState().user?.role !== ROLES.ADMIN
  ) {
    throw new ApiError(
      'Access denied.',
      'FORBIDDEN',
      403
    );
  }
}

function findStudent(id: string): Student {
  const student = db.students.find(
    (item) => item.id === id
  );

  if (!student) {
    throw new ApiError(
      'Student not found.',
      'NOT_FOUND',
      404
    );
  }

  return student;
}

function ensureUnique(
  input: CreateStudentInput,
  excludeId?: string
) {
  const duplicate = db.students.some(
    (student) =>
      student.id !== excludeId &&
      (
        student.email === input.email ||
        student.rollNumber === input.rollNumber
      )
  );

  if (duplicate) {
    throw new ApiError(
      'Email or roll number already exists.',
      'CONFLICT',
      409
    );
  }
}

export const studentService = {
  async getStudents(
    filters: StudentFilters
  ): Promise<StudentListResponse> {
    ensureStudentAdmin();

    const search = filters.search
      .trim()
      .toLowerCase();

    const result = db.students.filter(
      (student) => {
        const matchesSearch = [
          student.firstName,
          student.lastName,
          `${student.firstName} ${student.lastName}`,
          student.email,
          student.rollNumber,
        ].some((value) =>
          value.toLowerCase().includes(search)
        );

        return matchesSearch && (
          filters.status === 'ALL' ||
          student.status === filters.status
        );
      }
    ).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    const total = result.length;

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
        result.slice(start, start + limit)
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  },

  async getStudent(id: string): Promise<Student> {
    ensureStudentAdmin();

    return structuredClone(findStudent(id));
  },

  async createStudent(
    input: CreateStudentInput
  ): Promise<Student> {
    ensureStudentAdmin();

    const data = studentSchema.parse(input);

    ensureUnique(data);

    const now = new Date().toISOString();

    const student: Student = {
      id: crypto.randomUUID(),
      ...data,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };

    db.students.push(student);

    return structuredClone(student);
  },

  async updateStudent(
    id: string,
    input: UpdateStudentInput
  ): Promise<Student> {
    ensureStudentAdmin();

    const student = findStudent(id);
    const data = studentSchema.parse(input);

    ensureUnique(data, id);

    Object.assign(student, data, {
      updatedAt: new Date().toISOString(),
    });

    return structuredClone(student);
  },

  async updateStatus(
    id: string,
    status: StudentStatus
  ): Promise<Student> {
    ensureStudentAdmin();

    if (status !== 'ACTIVE' && status !== 'INACTIVE') {
      throw new ApiError(
        'Invalid student status.',
        'VALIDATION_ERROR',
        400
      );
    }

    const student = findStudent(id);

    student.status = status;
    student.updatedAt = new Date().toISOString();

    return structuredClone(student);
  },

  async deleteStudent(id: string): Promise<void> {
    ensureStudentAdmin();

    findStudent(id);

    const hasProfile = db.profiles.some(
      (profile) => profile.studentId === id
    );

    if (hasProfile) {
      throw new ApiError(
        'Remove the student profile before deleting the student.',
        'CONFLICT',
        409
      );
    }

    const hasEnrollments =
      enrollmentRepository.enrollments.some(
        (enrollment) => enrollment.studentId === id
      );

    if (hasEnrollments) {
      throw new ApiError(
        'Cannot delete a student with existing enrollments.',
        'CONFLICT',
        409
      );
    }

    const hasAttendance =
      attendanceRepository.records.some(
        (record) => record.studentId === id
      );

    if (hasAttendance) {
      throw new ApiError(
        'Cannot delete a student with attendance records.',
        'CONFLICT',
        409
      );
    }

    if (
      resultRepository.results.some(
        (result) => result.studentId === id
      )
    ) {
      throw new ApiError(
        'Cannot delete a student with examination results.',
        'CONFLICT',
        409
      );
    }

    db.students = db.students.filter(
      (student) => student.id !== id
    );
  },
};