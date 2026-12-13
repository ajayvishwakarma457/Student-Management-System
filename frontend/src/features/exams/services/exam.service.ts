import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { ROLES } from '../../../constants/roles';
import { ApiError } from '../../../utils/api-error';

import { academicRepository } from
  '../../../mocks/academic.repository';

import { examRepository as db } from
  '../../../mocks/exam.repository';

import {
  examSchema,
  examStatusSchema,
  getExamStart,
} from '../schemas/exam.schema';

import { resultRepository } from
  '../../../mocks/result.repository';

import type {
  Exam,
  ExamDetails,
  ExamInput,
  ExamFilters,
  ExamListResponse,
  ExamOptions,
  ExamStatus,
} from '../types/exam.types';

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

function findExam(id: string): Exam {
  const exam = db.exams.find(
    (item) => item.id === id
  );

  if (!exam) {
    throw new ApiError(
      'Exam not found.',
      'NOT_FOUND',
      404
    );
  }

  return exam;
}

function validateReferences(input: ExamInput) {
  const course = academicRepository.courses.find(
    (item) => item.id === input.courseId
  );

  const subject = academicRepository.subjects.find(
    (item) => item.id === input.subjectId
  );

  if (!course || !subject) {
    throw new ApiError(
      'Course or subject not found.',
      'NOT_FOUND',
      404
    );
  }

  if (subject.courseId !== course.id) {
    throw new ApiError(
      'Subject does not belong to the selected course.',
      'CONFLICT',
      409
    );
  }

  if (
    course.status !== 'ACTIVE' ||
    subject.status !== 'ACTIVE'
  ) {
    throw new ApiError(
      'Course and subject must be active.',
      'CONFLICT',
      409
    );
  }
}

function validateSchedule(
  input: ExamInput,
  excludeId?: string
) {
  const start = getExamStart(
    input.examDate,
    input.startTime
  );

  const end = start + input.duration * 60_000;

  const conflict = db.exams.some((exam) => {
    if (
      exam.id === excludeId ||
      exam.subjectId !== input.subjectId ||
      exam.status === 'CANCELLED'
    ) {
      return false;
    }

    const existingStart = getExamStart(
      exam.examDate,
      exam.startTime
    );

    const existingEnd =
      existingStart + exam.duration * 60_000;

    return (
      start < existingEnd &&
      end > existingStart
    );
  });

  if (conflict) {
    throw new ApiError(
      'Another examination overlaps this schedule.',
      'CONFLICT',
      409
    );
  }
}

function populate(exam: Exam): ExamDetails {
  const course = academicRepository.courses.find(
    (item) => item.id === exam.courseId
  );

  const subject = academicRepository.subjects.find(
    (item) => item.id === exam.subjectId
  );

  return {
    ...exam,
    courseName: course?.name ?? 'Unavailable course',
    subjectName: subject?.name ?? 'Unavailable subject',
  };
}

export const examService = {
  async getOptions(): Promise<ExamOptions> {
    ensureAdmin();

    return {
      courses: academicRepository.courses
        .filter((item) => item.status === 'ACTIVE')
        .map((item) => ({
          id: item.id,
          name: item.name,
        })),

      subjects: academicRepository.subjects
        .filter((item) => item.status === 'ACTIVE')
        .map((item) => ({
          id: item.id,
          name: item.name,
          courseId: item.courseId,
        })),
    };
  },

  async getExams(
    filters: ExamFilters
  ): Promise<ExamListResponse> {
    ensureAdmin();

    const search = filters.search
      .trim()
      .toLowerCase();

    const records = db.exams
      .map(populate)
      .filter((exam) => {
        const matchesSearch = [
          exam.name,
          exam.courseName,
          exam.subjectName,
        ].some((value) =>
          value.toLowerCase().includes(search)
        );

        return (
          matchesSearch &&
          (
            !filters.courseId ||
            exam.courseId === filters.courseId
          ) &&
          (
            !filters.subjectId ||
            exam.subjectId === filters.subjectId
          ) &&
          (
            filters.status === 'ALL' ||
            exam.status === filters.status
          )
        );
      })
      .sort((a, b) =>
        getExamStart(a.examDate, a.startTime) -
        getExamStart(b.examDate, b.startTime)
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

  async getExam(id: string): Promise<ExamDetails> {
    ensureAdmin();

    return structuredClone(
      populate(findExam(id))
    );
  },

  async createExam(
    input: ExamInput
  ): Promise<ExamDetails> {
    ensureAdmin();

    const data = examSchema.parse(input);

    validateReferences(data);
    validateSchedule(data);

    const now = new Date().toISOString();

    const exam: Exam = {
      id: crypto.randomUUID(),
      ...data,
      status: 'SCHEDULED',
      createdAt: now,
      updatedAt: now,
    };

    db.exams.push(exam);

    return structuredClone(populate(exam));
  },

  async updateExam(
    id: string,
    input: ExamInput
  ): Promise<ExamDetails> {
    ensureAdmin();

    const exam = findExam(id);

    if (exam.status !== 'SCHEDULED') {
      throw new ApiError(
        'Only scheduled exams can be edited.',
        'CONFLICT',
        409
      );
    }

    const data = examSchema.parse(input);

    validateReferences(data);
    validateSchedule(data, id);

    Object.assign(exam, data, {
      updatedAt: new Date().toISOString(),
    });

    return structuredClone(populate(exam));
  },

  async updateStatus(
    id: string,
    status: ExamStatus
  ): Promise<ExamDetails> {
    ensureAdmin();

    const nextStatus = examStatusSchema.parse(status);

    const exam = findExam(id);

    const transitions: Record<ExamStatus, ExamStatus[]> = {
      SCHEDULED: ['ONGOING', 'CANCELLED'],
      ONGOING: ['COMPLETED'],
      COMPLETED: [],
      CANCELLED: [],
    };

    if (!transitions[exam.status].includes(nextStatus)) {
      throw new ApiError(
        'Invalid exam status transition.',
        'CONFLICT',
        409
      );
    }

    const start = getExamStart(
      exam.examDate,
      exam.startTime
    );

    const end = start + exam.duration * 60_000;

    if (nextStatus === 'ONGOING') {
      validateReferences(exam);

      if (Date.now() < start || Date.now() >= end) {
        throw new ApiError(
          'Exam can only start during its scheduled time.',
          'CONFLICT',
          409
        );
      }
    }

    if (
      nextStatus === 'COMPLETED' &&
      Date.now() < end
    ) {
      throw new ApiError(
        'Exam duration has not finished.',
        'CONFLICT',
        409
      );
    }

    exam.status = nextStatus;
    exam.updatedAt = new Date().toISOString();

    return structuredClone(populate(exam));
  },

async deleteExam(id: string): Promise<void> {
  ensureAdmin();

  const exam = findExam(id);

  if (
    resultRepository.results.some(
      (result) => result.examId === id
    )
  ) {
    throw new ApiError(
      'Cannot delete an exam with existing results.',
      'CONFLICT',
      409
    );
  }

  if (
    exam.status === 'ONGOING' ||
    exam.status === 'COMPLETED'
  ) {
    throw new ApiError(
      'Ongoing or completed exams cannot be deleted.',
      'CONFLICT',
      409
    );
  }

  db.exams = db.exams.filter(
    (item) => item.id !== id
  );
},
};