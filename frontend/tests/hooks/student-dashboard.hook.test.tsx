import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useStudentDashboard } from
  '../../src/features/student-portal/hooks/useStudentPortal';
import type { StudentDashboard } from
  '../../src/features/student-portal/types/student-portal.types';
import { queryKeys } from '../../src/constants/query-keys';
import { ApiError } from '../../src/utils/api-error';

type AuthState = {
  user: { id: string; role: 'STUDENT' | 'ADMIN' | 'TEACHER' } | null;
  status: 'authenticated' | 'unauthenticated' | 'loading';
};

const mocks = vi.hoisted(() => ({
  state: {
    user: { id: 'student-1', role: 'STUDENT' },
    status: 'authenticated',
  } as AuthState,
  env: { IS_DEVELOPMENT: true, ENABLE_MOCK_AUTH: false },
  getDashboard: vi.fn(),
}));

vi.mock('../../src/stores', () => ({
  useAuthStore: (selector: (state: AuthState) => unknown) =>
    selector(mocks.state),
}));

vi.mock('../../src/config/env', () => ({ env: mocks.env }));

vi.mock('../../src/features/student-portal/services/student-portal.service', () => ({
  studentPortalService: { getDashboard: mocks.getDashboard },
}));

const dashboard: StudentDashboard = {
  studentId: 'student-profile-1',
  studentName: 'Test Student',
  statistics: {
    totalCourses: 1, totalSubjects: 1, totalAttendance: 1,
    attendancePercentage: 100, upcomingExams: 0, totalResults: 0,
    passedExams: 0, failedExams: 0, overallPercentage: null,
  },
  courses: [{ id: 'course-1', name: 'Backend Development',
    details: 'CRS001', description: 'Learn Node.js', status: 'ACTIVE' }],
  exams: [],
  performance: [],
};

let client: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useStudentDashboard', () => {
  beforeEach(() => {
    mocks.state = {
      user: { id: 'student-1', role: 'STUDENT' },
      status: 'authenticated',
    };
    mocks.env.ENABLE_MOCK_AUTH = false;
    mocks.getDashboard.mockReset();
    mocks.getDashboard.mockResolvedValue(dashboard);

    client = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          staleTime: Infinity,
          gcTime: Infinity,
          refetchOnWindowFocus: false,
          refetchOnReconnect: false,
        },
      },
    });
  });

  afterEach(() => {
    cleanup();
    client.clear();
  });

  it('fetches for an authenticated student in real mode', async () => {
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(dashboard);
    expect(mocks.getDashboard).toHaveBeenCalledTimes(1);
    expect(mocks.getDashboard).toHaveBeenCalledWith(expect.any(AbortSignal));
  });

  it('reports a loading state before data arrives', async () => {
    let resolve!: (value: StudentDashboard) => void;
    mocks.getDashboard.mockImplementationOnce(
      () => new Promise<StudentDashboard>(r => { resolve = r; })
    );
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    expect(result.current.isLoading).toBe(true);
    await act(async () => { resolve(dashboard); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it.each(['ADMIN', 'TEACHER'] as const)('does not automatically fetch for %s', role => {
    mocks.state.user = { id: 'other-user', role };
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it.each(['unauthenticated', 'loading'] as const)('does not automatically fetch when %s', status => {
    mocks.state.status = status;
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it('does not automatically fetch without a user ID', () => {
    mocks.state.user = { id: '', role: 'STUDENT' };
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it('does not automatically fetch in mock mode', () => {
    mocks.env.ENABLE_MOCK_AUTH = true;
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it('exposes API errors without fabricated data', async () => {
    const error = new ApiError('Forbidden', 'FORBIDDEN', 403);
    mocks.getDashboard.mockRejectedValueOnce(error);
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(error);
    expect(result.current.data).toBeUndefined();
  });

  it('can refetch and recover after an API error', async () => {
    mocks.getDashboard.mockRejectedValueOnce(new Error('Unavailable'));
    const { result } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(dashboard);
    expect(mocks.getDashboard).toHaveBeenCalledTimes(2);
  });

  it('uses separate cache keys for different user IDs', async () => {
    const { result, rerender } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data).toEqual(dashboard));

    const second = { ...dashboard, studentId: 'student-profile-2', studentName: 'Second Student' };
    mocks.getDashboard.mockResolvedValueOnce(second);
    mocks.state.user = { id: 'student-2', role: 'STUDENT' };
    rerender();

    await waitFor(() => expect(result.current.data).toEqual(second));
    expect(client.getQueryData([...queryKeys.studentPortal.all, 'dashboard', 'student-1'])).toEqual(dashboard);
    expect(client.getQueryData([...queryKeys.studentPortal.all, 'dashboard', 'student-2'])).toEqual(second);
    expect(mocks.getDashboard).toHaveBeenCalledTimes(2);
  });

  it('aborts an in-flight query when the hook unmounts', () => {
    mocks.getDashboard.mockImplementationOnce(() => new Promise(() => {}));
    const { unmount } = renderHook(useStudentDashboard, { wrapper: Wrapper });
    const signal = mocks.getDashboard.mock.calls[0]![0] as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
