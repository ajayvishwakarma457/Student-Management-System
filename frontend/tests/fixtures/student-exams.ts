import type { StudentExam, StudentExamsData, StudentExamsResponse } from '../../src/features/student-portal/types/student-portal.types';

export const sampleExam: StudentExam = {
  _id: 'exam-1',
  subjectId: 'subject-1',
  name: 'Final Examination',
  examDate: '2026-12-20T04:30:00.000Z',
  totalMarks: 100,
  passingMarks: 40,
  createdAt: '2026-12-09T12:29:01.296Z',
  updatedAt: '2026-12-09T12:29:01.296Z',
};

export function examsData(exams: StudentExam[] = [sampleExam], page = 1, limit = 10, total = exams.length): StudentExamsData {
  const totalPages = Math.ceil(total / limit);
  return { exams, pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 } };
}

export function examsResponse(data = examsData()): StudentExamsResponse {
  return { success: true, message: 'Resource retrieved successfully', data };
}
