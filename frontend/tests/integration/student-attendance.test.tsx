import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StudentAttendancePage from '../../src/features/student-portal/pages/StudentAttendancePage';
import { attendanceData, attendanceResponse, sampleAttendance } from '../fixtures/student-attendance';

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
  return <QueryClientProvider client={client}><StudentAttendancePage /></QueryClientProvider>;
}
const baseParams = { page: 1, limit: 10, sortBy: 'date', sortOrder: 'desc' };
function expectRequest(params: Record<string, unknown>) {
  expect(mocks.get).toHaveBeenLastCalledWith('/student/attendance', { params, signal: expect.any(AbortSignal) });
}
function apply() { fireEvent.click(screen.getByRole('button', { name: 'Apply filters' })); }
function setDate(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }

beforeEach(() => {
  mocks.state = { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' };
  mocks.env.ENABLE_MOCK_AUTH = false;
  mocks.get.mockReset().mockResolvedValue(attendanceResponse());
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } } });
});
afterEach(() => { cleanup(); client.clear(); });

describe('Student attendance page with real hook and service (mock HTTP)', () => {
  it('renders nested attendance fields and default pagination', async () => {
    render(page());
    expect(await screen.findByText('Node.js Fundamentals')).toBeInTheDocument();
    for (const value of ['09 Dec 2026', 'SUB001', 'Backend Development', 'PRESENT', 'Attended full lecture', 'Showing 1–1 of 1 records']) {
      expect(screen.getByText(value, { exact: true })).toBeInTheDocument();
    }
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expectRequest(baseParams);
  });
  it('shows loading before API resolution without an empty state', () => {
    mocks.get.mockImplementationOnce(() => new Promise(() => {}));
    render(page());
    expect(screen.getByRole('table').parentElement).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('No attendance records found.')).not.toBeInTheDocument();
  });
  it('renders empty data and disables navigation', async () => {
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([])));
    render(page());
    expect(await screen.findByText('No attendance records found.')).toBeInTheDocument();
    expect(screen.getByText('Showing 0–0 of 0 records')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  });
  it('shows an error and retries successfully', async () => {
    mocks.get.mockRejectedValueOnce(new Error('API unavailable'));
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('API unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Node.js Fundamentals')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });
  it('applies status and date filters together only after submission', async () => {
    render(page());
    await screen.findByText('Node.js Fundamentals');
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'ABSENT' } });
    setDate('From date', '2026-12-01');
    setDate('To date', '2026-12-31');
    expect(mocks.get).toHaveBeenCalledTimes(1);
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([])));
    apply();
    expect(await screen.findByText('No attendance records found.')).toBeInTheDocument();
    expectRequest({ ...baseParams, status: 'ABSENT', fromDate: '2026-12-01', toDate: '2026-12-31' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Node.js Fundamentals')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('ALL');
    expect(screen.getByLabelText('From date')).toHaveValue('');
    expect(screen.getByLabelText('To date')).toHaveValue('');
  });
  it('blocks invalid date ranges without calling the API', async () => {
    render(page());
    await screen.findByText('Node.js Fundamentals');
    setDate('From date', '2026-12-31');
    setDate('To date', '2026-12-01');
    expect(screen.getByRole('alert')).toHaveTextContent('From date cannot be later than to date.');
    expect(screen.getByRole('button', { name: 'Apply filters' })).toBeDisabled();
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
  it('accepts a single date boundary without blank parameters', async () => {
    render(page());
    await screen.findByText('Node.js Fundamentals');
    setDate('From date', '2026-12-09');
    apply();
    await waitFor(() => expectRequest({ ...baseParams, fromDate: '2026-12-09' }));
  });
  it('requests server page 2 and resets page on page-size change', async () => {
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([sampleAttendance], 1, 10, 21)));
    render(page());
    await screen.findByText('Node.js Fundamentals');
    const next = { ...sampleAttendance, _id: 'attendance-2', remarks: 'Second page record' };
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([next], 2, 10, 21)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Second page record')).toBeInTheDocument();
    expectRequest({ ...baseParams, page: 2 });
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([sampleAttendance], 1, 25, 21)));
    fireEvent.change(screen.getByRole('combobox', { name: 'Rows per page' }), { target: { value: '25' } });
    expect(await screen.findByText('Attended full lecture')).toBeInTheDocument();
    expectRequest({ ...baseParams, limit: 25 });
  });
  it('resets page when applying filters', async () => {
    mocks.get.mockResolvedValue(attendanceResponse(attendanceData([sampleAttendance], 1, 10, 21)));
    render(page());
    await screen.findByText('Node.js Fundamentals');
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([sampleAttendance], 2, 10, 21)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Showing 11–20 of 21 records');
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'PRESENT' } });
    apply();
    await waitFor(() => expectRequest({ ...baseParams, status: 'PRESENT' }));
  });
  it('handles missing populated references and remarks', async () => {
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([{ ...sampleAttendance, subjectId: null, studentId: null, remarks: undefined }])));
    render(page());
    expect(await screen.findByText('Unavailable subject')).toBeInTheDocument();
    expect(screen.getByText('PRESENT', { exact: true })).toBeInTheDocument();
  });
  it('hides old attendance while switching student accounts', async () => {
    const { rerender } = render(page());
    await screen.findByText('Node.js Fundamentals');
    let resolve!: (value: ReturnType<typeof attendanceResponse>) => void;
    mocks.get.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    rerender(page());
    expect(screen.queryByText('Node.js Fundamentals')).not.toBeInTheDocument();
    expect(screen.getByRole('table').parentElement).toHaveAttribute('aria-busy', 'true');
    resolve(attendanceResponse(attendanceData([])));
    expect(await screen.findByText('No attendance records found.')).toBeInTheDocument();
  });
  it('recovers from an out-of-range page', async () => {
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([sampleAttendance], 1, 10, 12)));
    render(page());
    await screen.findByText('Node.js Fundamentals');
    mocks.get.mockResolvedValueOnce(attendanceResponse(attendanceData([], 2, 10, 1)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Back to first page' }));
    expect(await screen.findByText('Node.js Fundamentals')).toBeInTheDocument();
  });
});
