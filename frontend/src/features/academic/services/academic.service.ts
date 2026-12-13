import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { ROLES } from '../../../constants/roles';
import { ApiError } from '../../../utils/api-error';

import { academicRepository as db } from
  '../../../mocks/academic.repository';

import { teacherRepository } from
  '../../../mocks/teacher.repository';

import {
  courseSchema,
  subjectSchema,
  academicFormSchema,
} from '../schemas/academic.schema';

import type {
  AcademicKind,
  AcademicRecord,
  AcademicFilters,
  AcademicListResponse,
  AcademicFormInput,
  AcademicStatus,
  AcademicOption,
} from '../types/academic.types';

import { enrollmentRepository } from
  '../../../mocks/enrollment.repository';

import { attendanceRepository } from
  '../../../mocks/attendance.repository';


import { examRepository } from
  '../../../mocks/exam.repository';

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

function getRecords(
  kind: AcademicKind
): AcademicRecord[] {
  return kind === 'courses'
    ? db.courses
    : db.subjects;
}

function findRecord(
  kind: AcademicKind,
  id: string
): AcademicRecord {
  const record = getRecords(kind).find(
    (item) => item.id === id
  );

  if (!record) {
    throw new ApiError(
      'Record not found.',
      'NOT_FOUND',
      404
    );
  }

  return record;
}

function ensureUnique(
  kind: AcademicKind,
  code: string,
  excludeId?: string
) {
  if (
    getRecords(kind).some(
      (item) =>
        item.id !== excludeId &&
        item.code === code
    )
  ) {
    throw new ApiError(
      'Code already exists.',
      'CONFLICT',
      409
    );
  }
}

function ensureParent(
  kind: AcademicKind,
  parentId: string,
  previousParentId?: string
) {
  const parent = kind === 'courses'
    ? teacherRepository.teachers.find(
      (item) => item.id === parentId
    )
    : db.courses.find(
      (item) => item.id === parentId
    );

  if (!parent) {
    throw new ApiError(
      'Related record not found.',
      'NOT_FOUND',
      404
    );
  }

  if (
    parent.status !== 'ACTIVE' &&
    parentId !== previousParentId
  ) {
    throw new ApiError(
      'Cannot assign an inactive record.',
      'CONFLICT',
      409
    );
  }
}

export const academicService = {
  async getList(
    kind: AcademicKind,
    filters: AcademicFilters
  ): Promise<AcademicListResponse> {
    ensureAdmin();

    const search = filters.search
      .trim()
      .toLowerCase();

    const records = getRecords(kind)
      .filter((item) => {
        const matchesSearch = [
          item.name,
          item.code,
          item.description,
        ].some((value) =>
          value.toLowerCase().includes(search)
        );

        const matchesStatus =
          filters.status === 'ALL' ||
          item.status === filters.status;

        return matchesSearch && matchesStatus;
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

  async getById(
    kind: AcademicKind,
    id: string
  ): Promise<AcademicRecord> {
    ensureAdmin();

    return structuredClone(
      findRecord(kind, id)
    );
  },

  async getParentOptions(
    kind: AcademicKind
  ): Promise<AcademicOption[]> {
    ensureAdmin();

    if (kind === 'courses') {
      return teacherRepository.teachers.map(
        (teacher) => ({
          id: teacher.id,
          name:
            `${teacher.firstName} ${teacher.lastName}`,
          status: teacher.status,
        })
      );
    }

    return db.courses.map((course) => ({
      id: course.id,
      name: course.name,
      status: course.status,
    }));
  },

  async create(
    kind: AcademicKind,
    input: AcademicFormInput
  ): Promise<AcademicRecord> {
    ensureAdmin();

    const values = academicFormSchema.parse(input);

    ensureUnique(kind, values.code);
    ensureParent(kind, values.parentId);

    const now = new Date().toISOString();

    const base = {
      id: crypto.randomUUID(),
      status: 'ACTIVE' as const,
      createdAt: now,
      updatedAt: now,
    };

    if (kind === 'courses') {
      const data = courseSchema.parse({
        code: values.code,
        name: values.name,
        description: values.description,
        teacherId: values.parentId,
      });

      const course = {
        ...base,
        ...data,
      };

      db.courses.push(course);

      return structuredClone(course);
    }

    const data = subjectSchema.parse({
      code: values.code,
      name: values.name,
      description: values.description,
      courseId: values.parentId,
      credits: values.credits,
    });

    const subject = {
      ...base,
      ...data,
    };

    db.subjects.push(subject);

    return structuredClone(subject);
  },

  async update(
    kind: AcademicKind,
    id: string,
    input: AcademicFormInput
  ): Promise<AcademicRecord> {
    ensureAdmin();

    const record = findRecord(kind, id);

    const values = academicFormSchema.parse(input);

    const previousParentId =
      'teacherId' in record
        ? record.teacherId
        : record.courseId;


        if (
  kind === 'subjects' &&
  values.parentId !== previousParentId &&
  examRepository.exams.some(
    (exam) => exam.subjectId === id
  )
) {
  throw new ApiError(
    'Cannot change the course of a subject with existing exams.',
    'CONFLICT',
    409
  );
}


        if (
  kind === 'subjects' &&
  values.parentId !== previousParentId &&
  attendanceRepository.records.some(
    (record) => record.subjectId === id
  )
) {
  throw new ApiError(
    'Cannot change the course of a subject with attendance records.',
    'CONFLICT',
    409
  );
}
      

    ensureUnique(kind, values.code, id);

    ensureParent(
      kind,
      values.parentId,
      previousParentId
    );

    const data = kind === 'courses'
      ? courseSchema.parse({
        code: values.code,
        name: values.name,
        description: values.description,
        teacherId: values.parentId,
      })
      : subjectSchema.parse({
        code: values.code,
        name: values.name,
        description: values.description,
        courseId: values.parentId,
        credits: values.credits,
      });

    Object.assign(record, data, {
      updatedAt: new Date().toISOString(),
    });

    return structuredClone(record);
  },

  async updateStatus(
    kind: AcademicKind,
    id: string,
    status: AcademicStatus
  ): Promise<AcademicRecord> {
    ensureAdmin();

    if (
      status !== 'ACTIVE' &&
      status !== 'INACTIVE'
    ) {
      throw new ApiError(
        'Invalid status.',
        'VALIDATION_ERROR',
        400
      );
    }

    const record = findRecord(kind, id);

    if (status === 'ACTIVE') {
      ensureParent(
        kind,
        'teacherId' in record
          ? record.teacherId
          : record.courseId
      );
    }

    record.status = status;
    record.updatedAt = new Date().toISOString();

    return structuredClone(record);
  },

  async remove(
    kind: AcademicKind,
    id: string
  ): Promise<void> {
    ensureAdmin();

    findRecord(kind, id);

    if (kind === 'courses') {
      const hasSubjects = db.subjects.some(
        (subject) => subject.courseId === id
      );

      if (hasSubjects) {
        throw new ApiError(
          'Remove assigned subjects before deleting this course.',
          'CONFLICT',
          409
        );
      }

      // Enrollment dependency validation:
      // Step 13.17.

      const hasEnrollments =
        enrollmentRepository.enrollments.some(
          (enrollment) => enrollment.courseId === id
        );

      if (hasEnrollments) {
        throw new ApiError(
          'Cannot delete a course with existing enrollments.',
          'CONFLICT',
          409
        );
      }

      const hasExams = examRepository.exams.some(
  (exam) => exam.courseId === id
);

if (hasExams) {
  throw new ApiError(
    'Cannot delete a course with existing exams.',
    'CONFLICT',
    409
  );
}


const hasSubjectExams = examRepository.exams.some(
  (exam) => exam.subjectId === id
);

if (hasSubjectExams) {
  throw new ApiError(
    'Cannot delete a subject with existing exams.',
    'CONFLICT',
    409
  );
}

      db.courses = db.courses.filter(
        (course) => course.id !== id
      );

      return;
    }

    // Attendance and exam dependency validation
    // will be added in their respective modules.

    const hasAttendance =
      attendanceRepository.records.some(
        (record) => record.subjectId === id
      );

    if (hasAttendance) {
      throw new ApiError(
        'Cannot delete a subject with attendance records.',
        'CONFLICT',
        409
      );
    }

    db.subjects = db.subjects.filter(
      (subject) => subject.id !== id
    );
  },
};