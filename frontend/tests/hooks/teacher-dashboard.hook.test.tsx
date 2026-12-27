import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTeacherDashboard } from
  '../../src/features/teacher-portal/hooks/useTeacherPortal';
import type { TeacherDashboard } from
  '../../src/features/teacher-portal/types/teacher-portal.types';
import { queryKeys } from '../../src/constants/query-keys';
import { ApiError } from '../../src/utils/api-error';

type AuthState = {
  user: { id: string; role: 'TEACHER' | 'ADMIN' | 'STUDENT' } | null;
  status: 'authenticated' | 'unauthenticated' | 'loading';
};

const mocks = vi.hoisted(() => ({
  state: {
    user: { id: 'teacher-1', role: 'TEACHER' },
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

vi.mock('../../src/features/teacher-portal/services/teacher-portal.service', () => ({
  teacherPortalService: { getDashboard: mocks.getDashboard },
}));

const dashboard: TeacherDashboard = {
  teacherId: 'teacher-profile-1',
  teacherName: 'Test Teacher',
  statistics: {
    totalCourses: 1,
    totalSubjects: 1,
    totalStudents: 1,
    totalExams: 1,
    scheduledExams: 0,
    totalResults: 0,
    attendancePercentage: 100,
    passPercentage: null,
  },
  courses: [],
  upcomingExams: [],
};

let client: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useTeacherDashboard', () => {
  beforeEach(() => {
    mocks.state = {
      user: { id: 'teacher-1', role: 'TEACHER' },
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

  it('fetches for an authenticated teacher in real mode', async () => {
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(dashboard);
    expect(mocks.getDashboard).toHaveBeenCalledTimes(1);
    expect(mocks.getDashboard).toHaveBeenCalledWith(expect.any(AbortSignal));
  });

  it('reports a loading state before data arrives', async () => {
    let resolve!: (value: TeacherDashboard) => void;
    mocks.getDashboard.mockImplementationOnce(
      () => new Promise<TeacherDashboard>(r => { resolve = r; })
    );
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    expect(result.current.isLoading).toBe(true);
    await act(async () => { resolve(dashboard); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it.each(['ADMIN', 'STUDENT'] as const)('does not automatically fetch for %s', role => {
    mocks.state.user = { id: 'other-user', role };
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it.each(['unauthenticated', 'loading'] as const)('does not automatically fetch when %s', status => {
    mocks.state.status = status;
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it('does not automatically fetch without a user ID', () => {
    mocks.state.user = { id: '', role: 'TEACHER' };
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it('does not automatically fetch in mock mode', () => {
    mocks.env.ENABLE_MOCK_AUTH = true;
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.getDashboard).not.toHaveBeenCalled();
  });

  it('exposes API errors without fabricated data', async () => {
    const error = new ApiError('Forbidden', 'FORBIDDEN', 403);
    mocks.getDashboard.mockRejectedValueOnce(error);
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(error);
    expect(result.current.data).toBeUndefined();
  });

  it('can refetch and recover after an API error', async () => {
    mocks.getDashboard.mockRejectedValueOnce(new Error('Unavailable'));
    const { result } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(dashboard);
    expect(mocks.getDashboard).toHaveBeenCalledTimes(2);
  });

  it('uses separate cache keys for different user IDs', async () => {
    const { result, rerender } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data).toEqual(dashboard));

    const second = { ...dashboard, teacherId: 'teacher-profile-2', teacherName: 'Second Teacher' };
    mocks.getDashboard.mockResolvedValueOnce(second);
    mocks.state.user = { id: 'teacher-2', role: 'TEACHER' };
    rerender();

    await waitFor(() => expect(result.current.data).toEqual(second));
    expect(client.getQueryData([...queryKeys.teacherPortal.all, 'dashboard', 'teacher-1'])).toEqual(dashboard);
    expect(client.getQueryData([...queryKeys.teacherPortal.all, 'dashboard', 'teacher-2'])).toEqual(second);
    expect(mocks.getDashboard).toHaveBeenCalledTimes(2);
  });

  it('aborts an in-flight query when the hook unmounts', () => {
    mocks.getDashboard.mockImplementationOnce(() => new Promise(() => {}));
    const { unmount } = renderHook(useTeacherDashboard, { wrapper: Wrapper });
    const signal = mocks.getDashboard.mock.calls[0]![0] as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
