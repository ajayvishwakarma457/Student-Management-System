import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { studentPortalService } from '../../src/features/student-portal/services/student-portal.service';
import { useStudentResults, useStudentReportCardData } from '../../src/features/student-portal/hooks/useStudentPortal';
import StudentResultsPage from '../../src/features/student-portal/pages/StudentResultsPage';
import type { StudentResult, StudentResultsData, StudentReportCardData, StudentResultsQueryParams } from '../../src/features/student-portal/types/student-portal.types';

type AuthState = { user: { id: string; role: string } | null; status: string };
const mocks = vi.hoisted(() => ({
  state: { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' } as AuthState,
  env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false },
  get: vi.fn(),
}));

vi.mock('../../src/services/api.service', () => ({ apiService: { get: mocks.get } }));
vi.mock('../../src/config/env', () => ({ env: mocks.env }));
vi.mock('../../src/stores', () => ({
  useAuthStore: Object.assign((selector: (state: AuthState) => unknown) => selector(mocks.state), { getState: () => mocks.state }),
}));
// jsdom cannot measure responsive SVG charts. Test the report data/UI separately from chart layout.
vi.mock('recharts', async importOriginal => ({
  ...await importOriginal<typeof import('recharts')>(),
  ResponsiveContainer: () => null,
}));

const student = { _id: 'student-profile-1', studentCode: 'ST001', firstName: 'Rahul Kumar', lastName: 'Sharma', status: 'ACTIVE' as const, email: 'rahul@example.com' };
const subject = { _id: 'subject-1', subjectCode: 'SUB001', name: 'Node.js Fundamentals', credits: 4, courseId: { _id: 'course-1', courseCode: 'CRS001', name: 'Backend Development', teacherId: null } };
const rows: StudentResult[] = [
  { name: 'Final Examination', marks: 85, grade: 'A', status: 'PASS' },
  { name: 'Development Test 2', marks: 65, grade: 'C', status: 'PASS' },
  { name: 'Development Test 3', marks: 25, grade: 'F', status: 'FAIL' },
].map((row, i) => ({
  _id: 'result-' + i, studentId: student,
  examId: { _id: 'exam-' + i, name: row.name, examDate: '2026-12-' + (20 + i) + 'T04:30:00.000Z', totalMarks: 100, passingMarks: 40, subjectId: subject },
  obtainedMarks: row.marks, grade: row.grade as StudentResult['grade'], status: row.status as StudentResult['status'],
  createdAt: '2026-12-29T01:' + (10 + i) + ':00.000Z', updatedAt: '2026-12-29T01:30:00.000Z',
}));
function resultsData(results: StudentResult[] = rows, page = 1, limit = 10, total = results.length): StudentResultsData {
  return { results, pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 } };
}
function reportData(empty = false): StudentReportCardData {
  const profile = empty ? { _id: 'student-profile-2', studentCode: 'ST002', firstName: 'Rohit', lastName: 'Sharma', status: 'ACTIVE' as const } : student;
  return {
    student: profile,
    reportCard: {
      studentId: profile._id,
      results: empty ? [] : rows.map(row => {
        const exam = row.examId!;
        return {
          _id: row._id, studentId: profile._id, examId: exam._id,
          obtainedMarks: row.obtainedMarks, grade: row.grade, status: row.status,
          createdAt: row.createdAt, updatedAt: row.updatedAt,
          exam: { _id: exam._id, name: exam.name, examDate: exam.examDate, totalMarks: exam.totalMarks, passingMarks: exam.passingMarks },
          subject: { _id: subject._id, subjectCode: subject.subjectCode, name: subject.name, credits: subject.credits, courseId: subject.courseId._id },
        };
      }),
      summary: empty
        ? { totalSubjects: 0, totalExams: 0, totalMarks: 0, obtainedMarks: 0, percentage: null, passed: 0, failed: 0 }
        : { totalSubjects: 1, totalExams: 3, totalMarks: 300, obtainedMarks: 175, percentage: 58.33, passed: 2, failed: 1 },
    },
  };
}
const response = <T,>(data: T) => ({ success: true, message: 'Resource retrieved successfully', data });
const defaults = { page: 1, limit: 10, sortBy: 'createdAt', sortOrder: 'desc' } as const;
let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
function page() { return <Wrapper><StudentResultsPage /></Wrapper>; }
function expectRequest(path: string, params: object) {
  expect(mocks.get).toHaveBeenLastCalledWith(path, { params, signal: expect.any(AbortSignal) });
}
beforeEach(() => {
  mocks.state = { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' };
  mocks.env.ENABLE_MOCK_AUTH = false;
  mocks.get.mockReset().mockImplementation(async (path: string, config?: { params?: StudentResultsQueryParams }) => {
    if (path === '/student/report-card') return response(reportData(mocks.state.user?.id === 'student-2'));
    if (path !== '/student/results') throw new Error('Unexpected endpoint: ' + path);
    const p = config?.params ?? {};
    const found = (mocks.state.user?.id === 'student-2' ? [] : rows)
      .filter(r => (!p.grade || r.grade === p.grade) && (!p.status || r.status === p.status) && (!p.examId || r.examId?._id === p.examId))
      .sort((a, b) => (p.sortOrder === 'asc' ? 1 : -1) * (p.sortBy === 'obtainedMarks' ? a.obtainedMarks - b.obtainedMarks : a.createdAt.localeCompare(b.createdAt)));
    const pg = p.page ?? 1;
    const limit = p.limit ?? 10;
    return response(resultsData(found.slice((pg - 1) * limit, pg * limit), pg, limit, found.length));
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } } });
});
afterEach(() => { cleanup(); client.clear(); });

describe('Student Results and Report Card services', () => {
  it('unwraps results and forwards parameters and cancellation', async () => {
    const params = { page: 1, limit: 10, grade: 'A', status: 'PASS', examId: 'exam-0', sortBy: 'obtainedMarks', sortOrder: 'asc' } as const;
    const signal = new AbortController().signal;
    expect(await studentPortalService.getResults(params, signal)).toEqual(resultsData([rows[0]]));
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith('/student/results', { params, signal });
  });
  it('unwraps report card and forwards course/subject filters', async () => {
    const params = { courseId: 'course-1', subjectId: 'subject-1' };
    const signal = new AbortController().signal;
    expect(await studentPortalService.getReportCardData(params, signal)).toEqual(reportData());
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith('/student/report-card', { params, signal });
  });
  it('preserves empty results and null report percentage', async () => {
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    expect(await studentPortalService.getResults()).toEqual(resultsData([]));
    expect(await studentPortalService.getReportCardData()).toEqual(reportData(true));
  });
  it('propagates errors without mock fallback', async () => {
    const error = new Error('API unavailable');
    mocks.get.mockRejectedValue(error);
    await expect(studentPortalService.getResults()).rejects.toBe(error);
    await expect(studentPortalService.getReportCardData()).rejects.toBe(error);
  });
});

describe('Authenticated hooks and cache isolation', () => {
  it.each(['ADMIN', 'TEACHER'])('disables both queries for %s', role => {
    mocks.state.user = { id: 'other', role };
    const { result } = renderHook(() => [useStudentResults(), useStudentReportCardData()] as const, { wrapper: Wrapper });
    expect(result.current.every(q => q.fetchStatus === 'idle')).toBe(true);
    expect(mocks.get).not.toHaveBeenCalled();
  });
  it.each(['loading', 'unauthenticated'])('disables queries while %s', status => {
    mocks.state.status = status;
    renderHook(() => [useStudentResults(), useStudentReportCardData()], { wrapper: Wrapper });
    expect(mocks.get).not.toHaveBeenCalled();
  });
  it('disables queries in mock mode', () => {
    mocks.env.ENABLE_MOCK_AUTH = true;
    renderHook(() => [useStudentResults(), useStudentReportCardData()], { wrapper: Wrapper });
    expect(mocks.get).not.toHaveBeenCalled();
  });
  it('disables queries with no identity', () => {
    mocks.state.user = null;
    renderHook(() => [useStudentResults(), useStudentReportCardData()], { wrapper: Wrapper });
    expect(mocks.get).not.toHaveBeenCalled();
  });
  it('does not expose either previous student response during a switch', async () => {
    const { result, rerender } = renderHook(() => [useStudentResults(defaults), useStudentReportCardData()] as const, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.every(q => q.isSuccess)).toBe(true));
    expect(result.current[0].data?.results).toHaveLength(3);
    expect(result.current[1].data?.reportCard.summary.obtainedMarks).toBe(175);
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    rerender();
    expect(result.current[0].data).toBeUndefined();
    expect(result.current[1].data).toBeUndefined();
    await waitFor(() => {
      expect(result.current[0].data?.results).toEqual([]);
      expect(result.current[1].data?.student.studentCode).toBe('ST002');
    });
    expect(result.current[1].data?.reportCard.summary.percentage).toBeNull();
  });
  it('aborts an in-flight request when the observer unmounts', () => {
    mocks.get.mockImplementation(() => new Promise(() => {}));
    const { unmount } = renderHook(() => useStudentResults(), { wrapper: Wrapper });
    const signal = mocks.get.mock.calls[0][1].signal as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
});

describe('Student Results page (real hooks/services, mocked HTTP)', () => {
  it('renders all three results and default pagination', async () => {
    render(page());
    expect(await screen.findByRole('button', { name: 'Final Examination' })).toBeInTheDocument();
    expect(screen.getByText('85/100')).toBeInTheDocument();
    expect(screen.getByText('65/100')).toBeInTheDocument();
    expect(screen.getByText('25/100')).toBeInTheDocument();
    expect(screen.getByText('Showing 1–3 of 3 records')).toBeInTheDocument();
    expectRequest('/student/results', defaults);
  });
  it('filters grade, status and exam and clears filters', async () => {
    render(page());
    await screen.findByRole('button', { name: 'Final Examination' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Grade' }), { target: { value: 'A' } });
    await waitFor(() => expectRequest('/student/results', { ...defaults, grade: 'A' }));
    expect(await screen.findByText('Showing 1–1 of 1 records')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await screen.findByRole('button', { name: 'Development Test 3' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'FAIL' } });
    await waitFor(() => expectRequest('/student/results', { ...defaults, status: 'FAIL' }));
    expect(await screen.findByText('25/100')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Development Test 3' }));
    await waitFor(() => expectRequest('/student/results', { ...defaults, status: 'FAIL', examId: 'exam-2' }));
    expect(await screen.findByText('Exam filter active')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Showing 1–3 of 3 records')).toBeInTheDocument();
  });
  it('sorts marks in descending and ascending order', async () => {
    render(page());
    await screen.findByText('85/100');
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), { target: { value: 'obtainedMarks' } });
    await waitFor(() => expectRequest('/student/results', { ...defaults, sortBy: 'obtainedMarks' }));
    await waitFor(() => expect(within(screen.getAllByRole('row')[1]).getByText('85/100')).toBeInTheDocument());
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort order' }), { target: { value: 'asc' } });
    await waitFor(() => expectRequest('/student/results', { ...defaults, sortBy: 'obtainedMarks', sortOrder: 'asc' }));
    await waitFor(() => expect(within(screen.getAllByRole('row')[1]).getByText('25/100')).toBeInTheDocument());
  });
  it('requests another page and resets page on limit change', async () => {
    mocks.get.mockResolvedValueOnce(response(resultsData(rows, 1, 10, 21)));
    render(page());
    await screen.findByText('85/100');
    mocks.get.mockResolvedValueOnce(response(resultsData(rows, 2, 10, 21)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Showing 11–20 of 21 records')).toBeInTheDocument();
    expectRequest('/student/results', { ...defaults, page: 2 });
    fireEvent.change(screen.getByRole('combobox', { name: 'Rows per page' }), { target: { value: '25' } });
    await waitFor(() => expectRequest('/student/results', { ...defaults, page: 1, limit: 25 }));
  });
  it('renders an empty results state', async () => {
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    render(page());
    expect(await screen.findByText('No examination results found.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });
  it('renders an API error and retries', async () => {
    mocks.get.mockRejectedValueOnce(new Error('API unavailable'));
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('API unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('85/100')).toBeInTheDocument();
  });
  it('displays the backend report card summary and exam rows', async () => {
    render(page());
    await screen.findByText('85/100');
    fireEvent.click(screen.getByRole('button', { name: 'My Report Card' }));
    expect(await screen.findByText('Rahul Kumar Sharma')).toBeInTheDocument();
    expect(screen.getByText('ST001')).toBeInTheDocument();
    expect(screen.getByText('58.33%')).toBeInTheDocument();
    expect(screen.getByText('175', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('300', { exact: true })).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Student Report Card' })).getAllByRole('row')).toHaveLength(4);
    expectRequest('/student/report-card', {});
  });
  it('shows no prior report records after switching students', async () => {
    const { rerender } = render(page());
    await screen.findByText('85/100');
    fireEvent.click(screen.getByRole('button', { name: 'My Report Card' }));
    await screen.findByText('Rahul Kumar Sharma');
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    rerender(page());
    expect(screen.queryByText('Rahul Kumar Sharma')).not.toBeInTheDocument();
    expect(await screen.findByText('Rohit Sharma')).toBeInTheDocument();
    expect(screen.getByText('N/A')).toBeInTheDocument();
    expect(screen.getByText('No examination results recorded.')).toBeInTheDocument();
    expect(screen.queryByText('85/100')).not.toBeInTheDocument();
  });
});
