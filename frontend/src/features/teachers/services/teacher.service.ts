import { env } from '../../../config/env';

import { useAuthStore } from '../../../stores';

import { ROLES } from '../../../constants/roles';

import { ApiError } from '../../../utils/api-error';

import { teacherRepository as db } from
  '../../../mocks/teacher.repository';

import { teacherSchema } from
  '../schemas/teacher.schema';

import { academicRepository } from
  '../../../mocks/academic.repository';

import type {
  Teacher,
  TeacherFilters,
  TeacherListResponse,
  TeacherStatus,
  CreateTeacherInput,
  UpdateTeacherInput,
} from '../types/teacher.types';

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

function findTeacher(id: string): Teacher {
  const teacher = db.teachers.find(
    (item) => item.id === id
  );

  if (!teacher) {
    throw new ApiError(
      'Teacher not found.',
      'NOT_FOUND',
      404
    );
  }

  return teacher;
}

function ensureUnique(
  input: CreateTeacherInput,
  excludeId?: string
) {
  const duplicate = db.teachers.some(
    (teacher) =>
      teacher.id !== excludeId &&
      (
        teacher.email === input.email ||
        teacher.employeeCode === input.employeeCode
      )
  );

  if (duplicate) {
    throw new ApiError(
      'Email or employee code already exists.',
      'CONFLICT',
      409
    );
  }
}

export const teacherService = {
  async getTeachers(
    filters: TeacherFilters
  ): Promise<TeacherListResponse> {
    ensureAdmin();

    const search = filters.search
      .trim()
      .toLowerCase();

    const result = db.teachers.filter(
      (teacher) => {
        const matchesSearch = [
          teacher.firstName,
          teacher.lastName,
          `${teacher.firstName} ${teacher.lastName}`,
          teacher.email,
          teacher.employeeCode,
          teacher.qualification,
          teacher.specialization,
        ].some((value) =>
          value.toLowerCase().includes(search)
        );

        const matchesStatus =
          filters.status === 'ALL' ||
          teacher.status === filters.status;

        return matchesSearch && matchesStatus;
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

  async getTeacher(id: string): Promise<Teacher> {
    ensureAdmin();

    return structuredClone(findTeacher(id));
  },

  async getActiveTeachers(): Promise<Teacher[]> {
    ensureAdmin();

    return structuredClone(
      db.teachers.filter(
        (teacher) => teacher.status === 'ACTIVE'
      )
    );
  },

  async createTeacher(
    input: CreateTeacherInput
  ): Promise<Teacher> {
    ensureAdmin();

    const data = teacherSchema.parse(input);

    ensureUnique(data);

    const now = new Date().toISOString();

    const teacher: Teacher = {
      id: crypto.randomUUID(),
      ...data,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };

    db.teachers.push(teacher);

    return structuredClone(teacher);
  },

  async updateTeacher(
    id: string,
    input: UpdateTeacherInput
  ): Promise<Teacher> {
    ensureAdmin();

    const teacher = findTeacher(id);

    const data = teacherSchema.parse(input);

    ensureUnique(data, id);

    Object.assign(teacher, data, {
      updatedAt: new Date().toISOString(),
    });

    return structuredClone(teacher);
  },

  async updateStatus(
    id: string,
    status: TeacherStatus
  ): Promise<Teacher> {
    ensureAdmin();

    if (
      status !== 'ACTIVE' &&
      status !== 'INACTIVE'
    ) {
      throw new ApiError(
        'Invalid teacher status.',
        'VALIDATION_ERROR',
        400
      );
    }

    const teacher = findTeacher(id);

    teacher.status = status;
    teacher.updatedAt = new Date().toISOString();

    return structuredClone(teacher);
  },

  async deleteTeacher(id: string): Promise<void> {
    ensureAdmin();

    findTeacher(id);

    const hasCourses =
      academicRepository.courses.some(
        (course) => course.teacherId === id
      );

    if (hasCourses) {
      throw new ApiError(
        'Cannot delete a teacher with assigned courses.',
        'CONFLICT',
        409
      );
    }

    db.teachers = db.teachers.filter(
      (teacher) => teacher.id !== id
    );
  },
};