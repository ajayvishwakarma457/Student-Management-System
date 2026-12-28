import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StudentExamsPage from '../../src/features/student-portal/pages/StudentExamsPage';
import { examsData, examsResponse, sampleExam } from '../fixtures/student-exams';

type AuthState = { user: { id: string; role: string } | null; status: string };
const mocks = vi.hoisted(() => ({
  state: { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' } as AuthState,
  env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false },
  get: vi.fn(),
}));
vi.mock('../../src/services/api.service', () => ({ apiService: { get: mocks.get } }));
vi.mock('../../src/config/env', () => ({ env: mocks.env }));
vi.mock('../../src/stores', () => ({ useAuthStore: Object.assign((selector: (state: AuthState) => unknown) => selector(mocks.state), { getState: () => mocks.state }) }));

let client: QueryClient;
function page() {
  return <QueryClientProvider client={client}><StudentExamsPage /></QueryClientProvider>;
}
const baseParams = { page: 1, limit: 10, sortBy: 'examDate', sortOrder: 'desc' };
function expectRequest(params: Record<string, unknown>) {
  expect(mocks.get).toHaveBeenLastCalledWith('/student/exams', { params, signal: expect.any(AbortSignal) });
}
function apply() { fireEvent.click(screen.getByRole('button', { name: 'Apply filters' })); }
function setDate(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }

beforeEach(() => {
  mocks.state = { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' };
  mocks.env.ENABLE_MOCK_AUTH = false;
  mocks.get.mockReset().mockResolvedValue(examsResponse());
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } } });
});
afterEach(() => { cleanup(); client.clear(); });

describe('Student exams page with real hook and service (mock HTTP)', () => {
  it('renders exam fields and default pagination', async () => {
    render(page());
    expect(await screen.findByText('Final Examination')).toBeInTheDocument();
    for (const value of ['100', '40', 'Showing 1–1 of 1 records']) {
      expect(screen.getByText(value, { exact: true })).toBeInTheDocument();
    }
    expect(screen.getByText(/20 Dec 2026, 10:00\s?am/i)).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expectRequest(baseParams);
  });
  it('shows loading before API resolution without an empty state', () => {
    mocks.get.mockImplementationOnce(() => new Promise(() => {}));
    render(page());
    expect(screen.getByRole('table').parentElement).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('No examinations found.')).not.toBeInTheDocument();
  });
  it('renders empty data and disables navigation', async () => {
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([])));
    render(page());
    expect(await screen.findByText('No examinations found.')).toBeInTheDocument();
    expect(screen.getByText('Showing 0–0 of 0 records')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  });
  it('shows an error and retries successfully', async () => {
    mocks.get.mockRejectedValueOnce(new Error('API unavailable'));
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('API unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Final Examination')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });
  it('applies trimmed search, date filters and sort together only after submission', async () => {
    render(page());
    await screen.findByText('Final Examination');
    fireEvent.change(screen.getByRole('textbox', { name: 'Search examinations' }), { target: { value: '  Missing exam  ' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by exam date' }), { target: { value: 'asc' } });
    setDate('From date', '2026-12-01');
    setDate('To date', '2026-12-31');
    expect(mocks.get).toHaveBeenCalledTimes(1);
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([])));
    apply();
    expect(await screen.findByText('No examinations found.')).toBeInTheDocument();
    expectRequest({ ...baseParams, search: 'Missing exam', fromDate: '2026-12-01T00:00:00.000+05:30', toDate: '2026-12-31T23:59:59.999+05:30', sortOrder: 'asc' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Final Examination')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Search examinations' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Sort by exam date' })).toHaveValue('desc');
    expect(screen.getByLabelText('From date')).toHaveValue('');
    expect(screen.getByLabelText('To date')).toHaveValue('');
  });
  it('blocks invalid date ranges without calling the API', async () => {
    render(page());
    await screen.findByText('Final Examination');
    setDate('From date', '2026-12-31');
    setDate('To date', '2026-12-01');
    expect(screen.getByRole('alert')).toHaveTextContent('From date cannot be later than to date.');
    expect(screen.getByRole('button', { name: 'Apply filters' })).toBeDisabled();
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
  it('accepts a single date boundary without blank parameters', async () => {
    render(page());
    await screen.findByText('Final Examination');
    setDate('From date', '2026-12-09');
    apply();
    await waitFor(() => expectRequest({ ...baseParams, fromDate: '2026-12-09T00:00:00.000+05:30' }));
  });
  it('requests server page 2 and resets page on page-size change', async () => {
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([sampleExam], 1, 10, 21)));
    render(page());
    await screen.findByText('Final Examination');
    const next = { ...sampleExam, _id: 'exam-2', name: 'Second page record' };
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([next], 2, 10, 21)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Second page record')).toBeInTheDocument();
    expectRequest({ ...baseParams, page: 2 });
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([sampleExam], 1, 25, 21)));
    fireEvent.change(screen.getByRole('combobox', { name: 'Rows per page' }), { target: { value: '25' } });
    expect(await screen.findByText('Final Examination')).toBeInTheDocument();
    expectRequest({ ...baseParams, limit: 25 });
  });
  it('resets page when applying filters', async () => {
    mocks.get.mockResolvedValue(examsResponse(examsData([sampleExam], 1, 10, 21)));
    render(page());
    await screen.findByText('Final Examination');
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([sampleExam], 2, 10, 21)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Showing 11–20 of 21 records');
    fireEvent.change(screen.getByRole('textbox', { name: 'Search examinations' }), { target: { value: 'Final' } });
    apply();
    await waitFor(() => expectRequest({ ...baseParams, search: 'Final' }));
  });
  it('accepts a same-day range using inclusive IST boundaries', async () => {
    render(page());
    await screen.findByText('Final Examination');
    setDate('From date', '2026-12-20');
    setDate('To date', '2026-12-20');
    apply();
    await waitFor(() => expectRequest({ ...baseParams, fromDate: '2026-12-20T00:00:00.000+05:30', toDate: '2026-12-20T23:59:59.999+05:30' }));
  });
  it('renders a fallback on malformed exam date', async () => {
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([{ ...sampleExam, examDate: 'invalid' }])));
    render(page());
    expect(await screen.findByText('Final Examination')).toBeInTheDocument();
    expect(screen.getByText('—', { exact: true })).toBeInTheDocument();
  });
  it('hides old exams while switching student accounts', async () => {
    const { rerender } = render(page());
    await screen.findByText('Final Examination');
    let resolve!: (value: ReturnType<typeof examsResponse>) => void;
    mocks.get.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    rerender(page());
    expect(screen.queryByText('Final Examination')).not.toBeInTheDocument();
    expect(screen.getByRole('table').parentElement).toHaveAttribute('aria-busy', 'true');
    resolve(examsResponse(examsData([])));
    expect(await screen.findByText('No examinations found.')).toBeInTheDocument();
  });
  it('recovers from an out-of-range page', async () => {
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([sampleExam], 1, 10, 12)));
    render(page());
    await screen.findByText('Final Examination');
    mocks.get.mockResolvedValueOnce(examsResponse(examsData([], 2, 10, 1)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Back to first page' }));
    expect(await screen.findByText('Final Examination')).toBeInTheDocument();
  });
});
