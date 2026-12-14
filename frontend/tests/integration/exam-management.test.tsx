import '../utils/integration-setup';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import ExamListPage from '../../src/features/exams/pages/ExamListPage';
import { examService } from '../../src/features/exams/services/exam.service';
import { getExamStart } from '../../src/features/exams/schemas/exam.schema';
import type { ExamInput, ExamFilters } from '../../src/features/exams/types/exam.types';
import { examRepository } from '../../src/mocks/exam.repository';
import { academicRepository } from '../../src/mocks/academic.repository';
import { resultRepository } from '../../src/mocks/result.repository';

const originalExams = examRepository.exams;
const originalResults = resultRepository.results;
const filters: ExamFilters = { search: '', courseId: '', subjectId: '', status: 'ALL', page: 1, limit: 10 };
const input: ExamInput = { name: 'Integration Final Exam', courseId: 'CR001', subjectId: 'SB001', type: 'FINAL', examDate: '2035-01-02', startTime: '10:00', duration: 120, totalMarks: 100, passingMarks: 40, description: 'Synthetic test exam' };
const create = (overrides: Partial<ExamInput> = {}) => examService.createExam({ ...input, ...overrides });
const start = getExamStart(input.examDate, input.startTime);

beforeEach(async () => {
  examRepository.exams = [];
  resultRepository.results = [];
  await loginAs('ADMIN');
});
afterEach(() => {
  vi.restoreAllMocks();
  examRepository.exams = originalExams;
  resultRepository.results = originalResults;
});

describe('Exam management page', () => {
  it('renders the management page', async () => {
    renderWithProviders(<ExamListPage />);
    expect(await screen.findByText('Exam Management')).toBeInTheDocument();
  });
  it('renders existing examinations', async () => {
    await create();
    renderWithProviders(<ExamListPage />);
    expect(await screen.findByText(input.name)).toBeInTheDocument();
  });
  it('searches after debounce', async () => {
    await create();
    await create({ name: 'Algorithms Quiz', subjectId: 'SB002' });
    const user = userEvent.setup();
    renderWithProviders(<ExamListPage />);
    expect(await screen.findByText('Algorithms Quiz')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search exams'), 'Integration Final');
    await waitFor(() => {
      expect(screen.getByText(input.name)).toBeInTheDocument();
      expect(screen.queryByText('Algorithms Quiz')).not.toBeInTheDocument();
    }, { timeout: 3000 });
  });
});

describe('Exam service integration', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(start - 86_400_000);
  });
  it('creates and populates an exam', async () => {
    const exam = await create();
    expect(exam).toMatchObject({ ...input, status: 'SCHEDULED', courseName: 'Computer Science', subjectName: 'Data Structures' });
    expect(examRepository.exams).toHaveLength(1);
  });
  it.each([
    ['empty name', { name: '' }],
    ['past date', { examDate: '2035-01-01', startTime: '09:00' }],
    ['invalid time', { startTime: '25:00' }],
    ['zero duration', { duration: 0 }],
    ['excess duration', { duration: 481 }],
    ['zero total marks', { totalMarks: 0 }],
    ['zero passing marks', { passingMarks: 0 }],
    ['excess passing marks', { passingMarks: 101 }],
  ] as const)('rejects %s', async (_label, overrides) => {
    await expect(create(overrides)).rejects.toMatchObject({ name: 'ZodError' });
    expect(examRepository.exams).toHaveLength(0);
  });
  it.each([{ courseId: 'missing' }, { subjectId: 'missing' }])('rejects missing references %j', async (overrides) => {
    await expect(create(overrides)).rejects.toThrow('Course or subject not found.');
  });
  it('rejects mismatched course and subject', async () => {
    await expect(create({ subjectId: 'SB003' })).rejects.toThrow('Subject does not belong to the selected course.');
  });
  it('rejects inactive courses', async () => {
    academicRepository.courses.find(c => c.id === input.courseId)!.status = 'INACTIVE';
    await expect(create()).rejects.toThrow('Course and subject must be active.');
  });
  it('rejects inactive subjects', async () => {
    academicRepository.subjects.find(s => s.id === input.subjectId)!.status = 'INACTIVE';
    await expect(create()).rejects.toThrow('Course and subject must be active.');
  });
  it('returns active options only', async () => {
    academicRepository.subjects.find(s => s.id === 'SB002')!.status = 'INACTIVE';
    const options = await examService.getOptions();
    expect(options.subjects.some(s => s.id === 'SB002')).toBe(false);
    expect(options.subjects.some(s => s.id === 'SB001')).toBe(true);
  });
  it('rejects overlapping exams', async () => {
    await create();
    await expect(create({ startTime: '11:00' })).rejects.toThrow('Another examination overlaps this schedule.');
  });
  it('allows adjacent exams', async () => {
    await create();
    await create({ startTime: '12:00' });
    expect(examRepository.exams).toHaveLength(2);
  });
  it('ignores cancelled exams for overlap', async () => {
    const exam = await create();
    await examService.updateStatus(exam.id, 'CANCELLED');
    await expect(create()).resolves.toMatchObject({ status: 'SCHEDULED' });
  });
  it('updates a scheduled exam without self-conflict', async () => {
    const exam = await create();
    await expect(examService.updateExam(exam.id, { ...input, name: 'Updated Exam' })).resolves.toMatchObject({ name: 'Updated Exam' });
  });
  it('retrieves exam details', async () => {
    const exam = await create();
    expect(await examService.getExam(exam.id)).toEqual(exam);
  });
  it('rejects missing exam', async () => {
    await expect(examService.getExam('missing')).rejects.toThrow('Exam not found.');
  });
  it('rejects starting too early', async () => {
    const exam = await create();
    await expect(examService.updateStatus(exam.id, 'ONGOING')).rejects.toThrow('Exam can only start during its scheduled time.');
  });
  it('starts and completes at valid times', async () => {
    const exam = await create();
    vi.mocked(Date.now).mockReturnValue(start);
    await expect(examService.updateStatus(exam.id, 'ONGOING')).resolves.toMatchObject({ status: 'ONGOING' });
    vi.mocked(Date.now).mockReturnValue(start + input.duration * 60_000);
    await expect(examService.updateStatus(exam.id, 'COMPLETED')).resolves.toMatchObject({ status: 'COMPLETED' });
  });
  it('rejects premature completion', async () => {
    const exam = await create();
    vi.mocked(Date.now).mockReturnValue(start);
    await examService.updateStatus(exam.id, 'ONGOING');
    await expect(examService.updateStatus(exam.id, 'COMPLETED')).rejects.toThrow('Exam duration has not finished.');
  });
  it('rejects invalid transitions', async () => {
    const exam = await create();
    await expect(examService.updateStatus(exam.id, 'COMPLETED')).rejects.toThrow('Invalid exam status transition.');
  });
  it('rejects editing cancelled exams', async () => {
    const exam = await create();
    await examService.updateStatus(exam.id, 'CANCELLED');
    await expect(examService.updateExam(exam.id, input)).rejects.toThrow('Only scheduled exams can be edited.');
  });
  it('deletes scheduled exams', async () => {
    const exam = await create();
    await examService.deleteExam(exam.id);
    expect(examRepository.exams).toHaveLength(0);
  });
  it('protects exams with results', async () => {
    const exam = await create();
    // Minimal dependency fixture: deleteExam reads only examId.
    resultRepository.results.push({ examId: exam.id } as (typeof resultRepository.results)[number]);
    await expect(examService.deleteExam(exam.id)).rejects.toThrow('Cannot delete an exam with existing results.');
  });
  it('protects ongoing exams', async () => {
    const exam = await create();
    vi.mocked(Date.now).mockReturnValue(start);
    await examService.updateStatus(exam.id, 'ONGOING');
    await expect(examService.deleteExam(exam.id)).rejects.toThrow('Ongoing or completed exams cannot be deleted.');
  });
  it('filters by course, subject and status', async () => {
    const first = await create();
    const second = await create({ courseId: 'CR002', subjectId: 'SB003' });
    await examService.updateStatus(second.id, 'CANCELLED');
    for (const selection of [{ courseId: 'CR001' }, { subjectId: 'SB001' }, { status: 'SCHEDULED' as const }]) {
      expect((await examService.getExams({ ...filters, ...selection })).items.map(e => e.id)).toEqual([first.id]);
    }
  });
  it('paginates sorted examinations', async () => {
    const first = await create();
    const second = await create({ startTime: '12:00' });
    const page = await examService.getExams({ ...filters, page: 2, limit: 1 });
    expect(page.pagination).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
    expect(page.items[0]?.id).toBe(second.id);
    expect(page.items[0]?.id).not.toBe(first.id);
  });
  it.each(['TEACHER', 'STUDENT'] as const)('denies %s access', async role => {
    await loginAs(role);
    await expect(examService.getExams(filters)).rejects.toThrow('Access denied.');
    await expect(create()).rejects.toThrow('Access denied.');
  });
});
