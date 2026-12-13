import { env } from '../../../config/env';
import { useAuthStore } from '../../../stores';
import { ROLES } from '../../../constants/roles';
import { ApiError } from '../../../utils/api-error';

import { studentRepository } from
  '../../../mocks/student.repository';

import { academicRepository } from
  '../../../mocks/academic.repository';

import { enrollmentRepository } from
  '../../../mocks/enrollment.repository';

import { examRepository } from
  '../../../mocks/exam.repository';

import { resultRepository as db } from
  '../../../mocks/result.repository';

import { bulkResultSchema } from
  '../schemas/result.schema';

import { calculateResult } from
  '../utils/calculate-result';

import type {
  Result,
  ResultRow,
  ResultOptions,
  BulkResultInput,
  StudentReportCard,
  ReportCardItem,
} from '../types/result.types';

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

function findCompletedExam(examId: string) {
  const exam = examRepository.exams.find(
    (item) => item.id === examId
  );

  if (!exam) {
    throw new ApiError(
      'Exam not found.',
      'NOT_FOUND',
      404
    );
  }

  if (exam.status !== 'COMPLETED') {
    throw new ApiError(
      'Results require a completed exam.',
      'CONFLICT',
      409
    );
  }

  return exam;
}

function findEligibleEnrollment(
  studentId: string,
  courseId: string,
  examDate: string
) {
  return enrollmentRepository.enrollments.find(
    (item) =>
      item.studentId === studentId &&
      item.courseId === courseId &&
      item.status === 'ACTIVE' &&
      item.enrollmentDate <= examDate
  );
}

export const resultService = {
  async getOptions(): Promise<ResultOptions> {
    ensureAdmin();

    return {
      exams: examRepository.exams
        .filter(
          (exam) => exam.status === 'COMPLETED'
        )
        .map((exam) => ({
          id: exam.id,
          name: exam.name,
          totalMarks: exam.totalMarks,
          passingMarks: exam.passingMarks,
        })),

      students: studentRepository.students.map(
        (student) => ({
          id: student.id,
          name:
            `${student.firstName} ${student.lastName}`,
        })
      ),
    };
  },

  async getResults(
    examId: string
  ): Promise<ResultRow[]> {
    ensureAdmin();

    const exam = findCompletedExam(examId);

    const rows: ResultRow[] = [];

    for (const student of studentRepository.students) {
      const existing = db.results.find(
        (item) =>
          item.studentId === student.id &&
          item.examId === examId
      );

      const enrollment = findEligibleEnrollment(
        student.id,
        exam.courseId,
        exam.examDate
      );

      if (
        !existing &&
        (!enrollment || student.status !== 'ACTIVE')
      ) {
        continue;
      }

      rows.push({
        studentId: student.id,

        studentName:
          `${student.firstName} ${student.lastName}`,

        rollNumber: student.rollNumber,

        result: existing
          ? structuredClone(existing)
          : null,
      });
    }

    return rows.sort((a, b) =>
      a.studentName.localeCompare(b.studentName)
    );
  },

  async saveBulkResults(
    input: BulkResultInput
  ): Promise<Result[]> {
    ensureAdmin();

    const data = bulkResultSchema.parse(input);

    const exam = findCompletedExam(data.examId);

    const staged = structuredClone(db.results);

    const saved: Result[] = [];

    const now = new Date().toISOString();

    for (const record of data.records) {
      const student = studentRepository.students.find(
        (item) => item.id === record.studentId
      );

      if (!student) {
        throw new ApiError(
          'Student not found.',
          'NOT_FOUND',
          404
        );
      }

      if (record.marksObtained > exam.totalMarks) {
        throw new ApiError(
          'Obtained marks exceed total marks.',
          'VALIDATION_ERROR',
          400
        );
      }

      const calculation = calculateResult(
        record.marksObtained,
        exam.totalMarks,
        exam.passingMarks
      );

      const existing = staged.find(
        (item) =>
          item.studentId === record.studentId &&
          item.examId === exam.id
      );

      if (existing) {
        Object.assign(existing, {
          marksObtained: record.marksObtained,
          remarks: record.remarks,
          ...calculation,
          updatedAt: now,
        });

        saved.push(existing);
        continue;
      }

      const enrollment = findEligibleEnrollment(
        student.id,
        exam.courseId,
        exam.examDate
      );

      if (
        !enrollment ||
        student.status !== 'ACTIVE'
      ) {
        throw new ApiError(
          'Student is not eligible for this exam.',
          'CONFLICT',
          409
        );
      }

      const result: Result = {
        id: crypto.randomUUID(),

        studentId: student.id,
        examId: exam.id,
        enrollmentId: enrollment.id,

        marksObtained: record.marksObtained,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        remarks: record.remarks,

        ...calculation,

        createdAt: now,
        updatedAt: now,
      };

      staged.push(result);
      saved.push(result);
    }

    // Commit only after all records pass validation.
    db.results = staged;

    return structuredClone(saved);
  },

  async deleteResult(id: string): Promise<void> {
    ensureAdmin();

    const exists = db.results.some(
      (item) => item.id === id
    );

    if (!exists) {
      throw new ApiError(
        'Result not found.',
        'NOT_FOUND',
        404
      );
    }

    db.results = db.results.filter(
      (item) => item.id !== id
    );
  },

  async getReportCard(
    studentId: string
  ): Promise<StudentReportCard> {
    ensureAdmin();

    const student = studentRepository.students.find(
      (item) => item.id === studentId
    );

    if (!student) {
      throw new ApiError(
        'Student not found.',
        'NOT_FOUND',
        404
      );
    }

    const items: ReportCardItem[] = db.results
      .filter(
        (result) => result.studentId === studentId
      )
      .map((result) => {
        const exam = examRepository.exams.find(
          (item) => item.id === result.examId
        );

        const subject = academicRepository.subjects.find(
          (item) => item.id === exam?.subjectId
        );

        return {
          ...result,

          examName:
            exam?.name ?? 'Unavailable exam',

          subjectName:
            subject?.name ?? 'Unavailable subject',

          examDate: exam?.examDate ?? '',
        };
      })
      .sort((a, b) =>
        a.examDate.localeCompare(b.examDate)
      );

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
      studentId,

      studentName:
        `${student.firstName} ${student.lastName}`,

      rollNumber: student.rollNumber,

      items,

      totalMarks,
      marksObtained,

      percentage: totalMarks > 0
        ? Number(
            (
              marksObtained / totalMarks * 100
            ).toFixed(2)
          )
        : null,

      passedExams,
      failedExams,

      status: items.length === 0
        ? 'PENDING'
        : failedExams > 0
          ? 'FAIL'
          : 'PASS',
    };
  },
};