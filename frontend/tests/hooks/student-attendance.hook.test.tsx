import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStudentAttendance } from '../../src/features/student-portal/hooks/useStudentPortal';
import type { StudentAttendanceQueryParams } from '../../src/features/student-portal/types/student-portal.types';
import { queryKeys } from '../../src/constants/query-keys';
import { attendanceData } from '../fixtures/student-attendance';

type AuthState = { user: { id: string; role: string } | null; status: string };
const mocks = vi.hoisted(() => ({
  state: { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' } as AuthState,
  env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false },
  getAttendance: vi.fn(),
}));
vi.mock('../../src/stores', () => ({ useAuthStore: (selector: (state: AuthState) => unknown) => selector(mocks.state) }));
vi.mock('../../src/config/env', () => ({ env: mocks.env }));
vi.mock('../../src/features/student-portal/services/student-portal.service', () => ({ studentPortalService: { getAttendance: mocks.getAttendance } }));
let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  mocks.state = { user: { id: 'student-1', role: 'STUDENT' }, status: 'authenticated' };
  mocks.env.ENABLE_MOCK_AUTH = false;
  mocks.getAttendance.mockReset().mockResolvedValue(attendanceData());
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } } });
});
afterEach(() => { cleanup(); client.clear(); });

describe('useStudentAttendance', () => {
  it('fetches attendance with the query parameters and cancellation signal', async () => {
    const params = { page: 1, limit: 10 };
    const { result } = renderHook(() => useStudentAttendance(params), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data).toEqual(attendanceData()));
    expect(mocks.getAttendance).toHaveBeenCalledExactlyOnceWith(params, expect.any(AbortSignal));
  });
  it.each(['ADMIN', 'TEACHER'])('does not fetch for %s', role => {
    mocks.state.user = { id: 'other', role };
    const { result } = renderHook(() => useStudentAttendance(), { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getAttendance).not.toHaveBeenCalled();
  });
  it.each(['loading', 'unauthenticated'])('does not fetch when %s', status => {
    mocks.state.status = status;
    const { result } = renderHook(() => useStudentAttendance(), { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getAttendance).not.toHaveBeenCalled();
  });
  it.each([null, { id: '', role: 'STUDENT' }])('does not fetch with missing identity', user => {
    mocks.state.user = user;
    renderHook(() => useStudentAttendance(), { wrapper: Wrapper });
    expect(mocks.getAttendance).not.toHaveBeenCalled();
  });
  it('does not fetch in mock mode', () => {
    mocks.env.ENABLE_MOCK_AUTH = true;
    renderHook(() => useStudentAttendance(), { wrapper: Wrapper });
    expect(mocks.getAttendance).not.toHaveBeenCalled();
  });
  it('exposes failures without fabricated records', async () => {
    const error = new Error('API unavailable');
    mocks.getAttendance.mockRejectedValueOnce(error);
    const { result } = renderHook(() => useStudentAttendance(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.error).toBe(error));
    expect(result.current.data).toBeUndefined();
  });
  it('uses distinct cache entries for different pagination and filter parameters', async () => {
    const p1: StudentAttendanceQueryParams = { page: 1, limit: 10 };
    const p2: StudentAttendanceQueryParams = { page: 2, limit: 10, status: 'PRESENT' };
    const second = attendanceData([], 2, 10, 0);
    const { result, rerender } = renderHook(({ params }) => useStudentAttendance(params), { wrapper: Wrapper, initialProps: { params: p1 } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    mocks.getAttendance.mockResolvedValueOnce(second);
    rerender({ params: p2 });
    await waitFor(() => expect(result.current.data).toEqual(second));
    expect(client.getQueryData([...queryKeys.studentPortal.all, 'attendance', 'student-1', p1])).toEqual(attendanceData());
    expect(client.getQueryData([...queryKeys.studentPortal.all, 'attendance', 'student-1', p2])).toEqual(second);
  });
  it('never displays the previous student attendance while the next request is pending', async () => {
    const params = { page: 1, limit: 10 };
    const { result, rerender } = renderHook(() => useStudentAttendance(params), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data).toEqual(attendanceData()));
    let resolve!: (data: ReturnType<typeof attendanceData>) => void;
    mocks.getAttendance.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    rerender();
    expect(result.current.data).toBeUndefined();
    expect(result.current.isPending).toBe(true);
    resolve(attendanceData([]));
    await waitFor(() => expect(result.current.data).toEqual(attendanceData([])));
    expect(client.getQueryData([...queryKeys.studentPortal.all, 'attendance', 'student-1', params])).toEqual(attendanceData());
    expect(client.getQueryData([...queryKeys.studentPortal.all, 'attendance', 'student-2', params])).toEqual(attendanceData([]));
  });
  it('aborts an in-flight request on unmount', () => {
    mocks.getAttendance.mockImplementationOnce(() => new Promise(() => {}));
    const { unmount } = renderHook(() => useStudentAttendance(), { wrapper: Wrapper });
    const signal = mocks.getAttendance.mock.calls[0][1] as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
