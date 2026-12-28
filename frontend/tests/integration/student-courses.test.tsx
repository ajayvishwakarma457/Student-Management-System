import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StudentCoursesPage from '../../src/features/student-portal/pages/StudentCoursesPage';
import { coursesData, coursesResponse, sampleCourse } from '../fixtures/student-courses';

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
  return <QueryClientProvider client={client}><StudentCoursesPage /></QueryClientProvider>;
}
beforeEach(() => {
  mocks.state = { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' };
  mocks.env.ENABLE_MOCK_AUTH = false;
  mocks.get.mockReset().mockResolvedValue(coursesResponse());
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } } });
});
afterEach(() => { cleanup(); client.clear(); });

describe('Student courses page with real hook and service (mock HTTP)', () => {
  it('renders course fields and server pagination metadata', async () => {
    render(page());
    expect(await screen.findByText('Backend Development')).toBeInTheDocument();
    for (const value of ['CRS001', sampleCourse.description!, '6 months', 'ACTIVE', 'Showing 1–1 of 1 records']) {
      expect(screen.getByText(value, { exact: true })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith('/student/courses', {
      params: { page: 1, limit: 10, sortBy: 'createdAt', sortOrder: 'desc' }, signal: expect.any(AbortSignal),
    });
  });
  it('shows loading rather than empty state before the API completes', () => {
    mocks.get.mockImplementationOnce(() => new Promise(() => {}));
    render(page());
    expect(screen.getByRole('table').parentElement).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('No courses found.')).not.toBeInTheDocument();
  });
  it('renders an empty result and disables pagination controls', async () => {
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([])));
    render(page());
    expect(await screen.findByText('No courses found.')).toBeInTheDocument();
    expect(screen.getByText('Showing 0–0 of 0 records')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  });
  it('renders an error and recovers with retry', async () => {
    mocks.get.mockRejectedValueOnce(new Error('API unavailable'));
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('API unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Backend Development')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });
  it('debounces search, sends it to the server, and omits it when cleared', async () => {
    render(page());
    await screen.findByText('Backend Development');
    const input = screen.getByRole('textbox', { name: 'Search courses' });
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([])));
    fireEvent.change(input, { target: { value: '  unknown  ' } });
    expect(screen.queryByText('Backend Development')).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledTimes(1);
    await screen.findByText('No courses found.');
    expect(mocks.get).toHaveBeenLastCalledWith('/student/courses', { params: expect.objectContaining({ search: 'unknown', page: 1 }), signal: expect.any(AbortSignal) });
    fireEvent.change(input, { target: { value: '' } });
    // Clearing returns to the cached default query; it need not trigger a new request.
    expect(await screen.findByText('Backend Development')).toBeInTheDocument();
  });
  it('filters status through the server and restores all records', async () => {
    render(page());
    await screen.findByText('Backend Development');
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([])));
    const select = screen.getByRole('combobox', { name: 'Filter status' });
    fireEvent.change(select, { target: { value: 'INACTIVE' } });
    expect(await screen.findByText('No courses found.')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenLastCalledWith('/student/courses', { params: expect.objectContaining({ status: 'INACTIVE', page: 1 }), signal: expect.any(AbortSignal) });
    fireEvent.change(select, { target: { value: 'ALL' } });
    expect(await screen.findByText('Backend Development')).toBeInTheDocument();
  });
  it('requests the next server page instead of slicing the returned records', async () => {
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([sampleCourse], 1, 10, 21)));
    render(page());
    await screen.findByText('Backend Development');
    const next = { ...sampleCourse, _id: 'course-2', name: 'Second page course' };
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([next], 2, 10, 21)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Second page course')).toBeInTheDocument();
    expect(screen.queryByText('Backend Development')).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenLastCalledWith('/student/courses', { params: expect.objectContaining({ page: 2, limit: 10 }), signal: expect.any(AbortSignal) });
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([sampleCourse], 1, 25, 21)));
    fireEvent.change(screen.getByRole('combobox', { name: 'Rows per page' }), { target: { value: '25' } });
    expect(await screen.findByText('Backend Development')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenLastCalledWith('/student/courses', { params: expect.objectContaining({ page: 1, limit: 25 }), signal: expect.any(AbortSignal) });
  });
  it('does not show another student course even while fetching after account switch', async () => {
    const { rerender } = render(page());
    await screen.findByText('Backend Development');
    let resolve!: (value: ReturnType<typeof coursesResponse>) => void;
    mocks.get.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    rerender(page());
    expect(screen.queryByText('Backend Development')).not.toBeInTheDocument();
    expect(screen.getByRole('table').parentElement).toHaveAttribute('aria-busy', 'true');
    resolve(coursesResponse(coursesData([])));
    await screen.findByText('No courses found.');
    expect(screen.queryByText('Backend Development')).not.toBeInTheDocument();
  });
  it('blocks automatic fetching in mock mode', async () => {
    mocks.env.ENABLE_MOCK_AUTH = true;
    render(page());
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My Courses' })).toBeInTheDocument());
    expect(mocks.get).not.toHaveBeenCalled();
    expect(screen.queryByText('Backend Development')).not.toBeInTheDocument();
  });
  it('returns to page 1 when a previously available page becomes invalid', async () => {
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([sampleCourse], 1, 10, 12)));
    render(page());
    await screen.findByText('Backend Development');
    mocks.get.mockResolvedValueOnce(coursesResponse(coursesData([], 2, 10, 1)));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Back to first page' }));
    expect(await screen.findByText('Backend Development')).toBeInTheDocument();
  });
});
