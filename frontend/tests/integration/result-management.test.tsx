import '../utils/integration-setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import ResultListPage from '../../src/features/results/pages/ResultListPage';
import { resultService } from '../../src/features/results/services/result.service';
import { examRepository } from '../../src/mocks/exam.repository';
import { resultRepository } from '../../src/mocks/result.repository';
import { studentRepository } from '../../src/mocks/student.repository';
import { enrollmentRepository } from '../../src/mocks/enrollment.repository';

const originalExams = examRepository.exams;
const originalResults = resultRepository.results;
const exam: (typeof originalExams)[number] = {
  id: 'EX-TEST', name: 'Integration Final Exam', courseId: 'CR001',
  subjectId: 'SB001', type: 'FINAL', examDate: '2026-12-05',
  startTime: '10:00', duration: 120, totalMarks: 100, passingMarks: 40,
  description: 'Synthetic exam', status: 'COMPLETED',
  createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-05T09:00:00Z',
};
const record = (studentId = 'ST001', marksObtained = 85, remarks = '') => ({ studentId, marksObtained, remarks });
const save = (...records: ReturnType<typeof record>[]) => resultService.saveBulkResults({ examId: exam.id, records });

beforeEach(async () => {
  examRepository.exams = [structuredClone(exam)];
  resultRepository.results = [];
  await loginAs('ADMIN');
});
afterEach(() => {
  examRepository.exams = originalExams;
  resultRepository.results = originalResults;
});

async function openEditor() {
  const user = userEvent.setup();
  renderWithProviders(<ResultListPage />);
  await user.selectOptions(await screen.findByLabelText('Select Completed Exam'), exam.id);
  await screen.findByLabelText('Marks for Rahul Sharma');
  return user;
}

describe('Result management page', () => {
  it('renders the page', async () => {
    renderWithProviders(<ResultListPage />);
    expect(await screen.findByText('Result Management')).toBeInTheDocument();
  });
  it('loads eligible students', async () => {
    await openEditor();
    expect(screen.getByLabelText('Marks for Priya Patel')).toBeInTheDocument();
    expect(screen.queryByLabelText('Marks for Amit Verma')).not.toBeInTheDocument();
  });
  it('saves marks and refreshes the displayed result', async () => {
    const user = await openEditor();
    await user.type(screen.getByLabelText('Marks for Rahul Sharma'), '85');
    await user.click(screen.getByRole('button', { name: 'Save Results' }));
    await waitFor(() => {
      expect(resultRepository.results[0]).toMatchObject({ marksObtained: 85, grade: 'A' });
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
  });
  it('disables save for invalid marks', async () => {
    const user = await openEditor();
    await user.type(screen.getByLabelText('Marks for Rahul Sharma'), '101');
    expect(screen.getByRole('button', { name: 'Save Results' })).toBeDisabled();
    expect(screen.getByText(/Enter valid marks between/)).toBeInTheDocument();
  });
  it('resets unsaved changes', async () => {
    const user = await openEditor();
    const marks = screen.getByLabelText('Marks for Rahul Sharma');
    await user.type(marks, '85');
    await user.click(screen.getByRole('button', { name: 'Reset Changes' }));
    expect(marks).toHaveValue(null);
  });
  it('searches students', async () => {
    const user = await openEditor();
    await user.type(screen.getByLabelText('Search students'), 'ROLL001');
    expect(screen.getByLabelText('Marks for Rahul Sharma')).toBeInTheDocument();
    expect(screen.queryByLabelText('Marks for Priya Patel')).not.toBeInTheDocument();
  });
  it('deletes a saved result after confirmation', async () => {
    await save(record());
    const user = await openEditor();
    const row = screen.getByLabelText('Marks for Rahul Sharma').closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Delete result' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(resultRepository.results).toHaveLength(0));
  });
  it('shows an options loading error', async () => {
    vi.spyOn(resultService, 'getOptions').mockRejectedValueOnce(new Error('Test failure'));
    renderWithProviders(<ResultListPage />);
    expect(await screen.findByText('Result options unavailable')).toBeInTheDocument();
  });
});

describe('Result service integration', () => {
  it('lists completed exams only', async () => {
    examRepository.exams.push({ ...exam, id: 'EX-OTHER', status: 'SCHEDULED' });
    expect((await resultService.getOptions()).exams.map(e => e.id)).toEqual([exam.id]);
  });
  it('returns eligible students in name order', async () => {
    expect((await resultService.getResults(exam.id)).map(r => r.studentId)).toEqual(['ST002', 'ST001']);
  });
  it('saves a batch of results', async () => {
    expect(await save(record(), record('ST002', 30))).toHaveLength(2);
    expect(resultRepository.results).toHaveLength(2);
  });
  it('updates rather than duplicates existing results', async () => {
    const [first] = await save(record());
    const [updated] = await save(record('ST001', 95, 'Corrected'));
    expect(updated).toMatchObject({ id: first.id, marksObtained: 95, remarks: 'Corrected', grade: 'A+' });
    expect(resultRepository.results).toHaveLength(1);
  });
  it.each([[-1], [1.5], [1001]])('rejects schema-invalid marks %s', async marks => {
    await expect(save(record('ST001', marks))).rejects.toMatchObject({ name: 'ZodError' });
  });
  it('rejects marks above exam total', async () => {
    await expect(save(record('ST001', 101))).rejects.toThrow('Obtained marks exceed total marks.');
  });
  it('rejects an empty batch', async () => {
    await expect(save()).rejects.toMatchObject({ name: 'ZodError' });
  });
  it('rejects duplicate students in a batch', async () => {
    await expect(save(record(), record())).rejects.toMatchObject({ name: 'ZodError' });
  });
  it('rejects a missing student', async () => {
    await expect(save(record('missing'))).rejects.toThrow('Student not found.');
  });
  it('rejects a missing exam', async () => {
    await expect(resultService.getResults('missing')).rejects.toThrow('Exam not found.');
  });
  it('rejects an incomplete exam', async () => {
    examRepository.exams[0].status = 'SCHEDULED';
    await expect(save(record())).rejects.toThrow('Results require a completed exam.');
  });
  it('rejects an inactive student', async () => {
    studentRepository.students.find(s => s.id === 'ST001')!.status = 'INACTIVE';
    await expect(save(record())).rejects.toThrow('Student is not eligible for this exam.');
  });
  it('rejects missing enrollment', async () => {
    examRepository.exams[0].courseId = 'CR002';
    await expect(save(record('ST002'))).rejects.toThrow('Student is not eligible for this exam.');
  });
  it('rejects enrollment after exam date', async () => {
    enrollmentRepository.enrollments.find(e => e.id === 'EN001')!.enrollmentDate = '2026-12-06';
    await expect(save(record())).rejects.toThrow('Student is not eligible for this exam.');
  });
  it('rolls back a batch if a later record fails', async () => {
    await save(record('ST001', 50));
    const before = structuredClone(resultRepository.results);
    await expect(save(record('ST001', 95), record('ST002', 101))).rejects.toThrow();
    expect(resultRepository.results).toEqual(before);
  });
  it('allows historical result correction', async () => {
    await save(record());
    studentRepository.students.find(s => s.id === 'ST001')!.status = 'INACTIVE';
    expect(await save(record('ST001', 90))).toMatchObject([{ marksObtained: 90 }]);
  });
  it.each([[0, 'F', 'FAIL'], [39, 'F', 'FAIL'], [40, 'D', 'PASS'], [50, 'C', 'PASS'], [60, 'B', 'PASS'], [70, 'B+', 'PASS'], [80, 'A', 'PASS'], [90, 'A+', 'PASS'], [100, 'A+', 'PASS']] as const)('calculates grade for %s marks', async (marks, grade, status) => {
    expect(await save(record('ST001', marks))).toMatchObject([{ percentage: marks, grade, status }]);
  });
  it('returns a weighted report card and overall failure', async () => {
    await save(record('ST001', 80));
    examRepository.exams.push({ ...exam, id: 'EX-SECOND', totalMarks: 50, passingMarks: 20 });
    await resultService.saveBulkResults({ examId: 'EX-SECOND', records: [record('ST001', 10)] });
    expect(await resultService.getReportCard('ST001')).toMatchObject({ totalMarks: 150, marksObtained: 90, percentage: 60, passedExams: 1, failedExams: 1, status: 'FAIL' });
  });
  it('returns a pending empty report card', async () => {
    expect(await resultService.getReportCard('ST001')).toMatchObject({ items: [], percentage: null, status: 'PENDING' });
  });
  it('rejects a missing report card student', async () => {
    await expect(resultService.getReportCard('missing')).rejects.toThrow('Student not found.');
  });
  it('deletes a result', async () => {
    const [saved] = await save(record());
    await resultService.deleteResult(saved.id);
    expect(resultRepository.results).toHaveLength(0);
  });
  it('rejects deleting a missing result', async () => {
    await expect(resultService.deleteResult('missing')).rejects.toThrow('Result not found.');
  });
  it.each(['TEACHER', 'STUDENT'] as const)('denies %s access', async role => {
    await loginAs(role);
    await expect(resultService.getOptions()).rejects.toThrow('Access denied.');
    await expect(save(record())).rejects.toThrow('Access denied.');
    await expect(resultService.getReportCard('ST001')).rejects.toThrow('Access denied.');
  });
});
