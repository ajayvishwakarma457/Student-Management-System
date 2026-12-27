import type { ReactNode } from 'react';

import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import {
  renderHook,
  waitFor,
  cleanup,
} from '@testing-library/react';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import type { Role } from
  '../../../src/constants/roles';

const mocks = vi.hoisted(() => ({
  getAdminDashboard: vi.fn(),

  authState: {
    status: 'authenticated',

    user: {
      id: 'admin-001',
      role: 'ADMIN' as Role,
    },
  },
}));

vi.mock('../../../src/stores', () => ({
  useAuthStore: (
    selector: (state: typeof mocks.authState) => unknown
  ) => selector(mocks.authState),
}));

vi.mock(
  '../../../src/features/dashboard/services/dashboard.service',
  () => ({
    dashboardService: {
      getAdminDashboard: mocks.getAdminDashboard,
    },
  })
);

import { useAdminDashboard } from
  '../../../src/features/dashboard/hooks/useAdminDashboard';

import { dashboardMock } from
  '../../../src/features/dashboard/mocks/dashboard.mock';

let queryClient: QueryClient;

function Wrapper({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

describe('useAdminDashboard', () => {
  beforeEach(() => {
    mocks.getAdminDashboard.mockReset();

    mocks.authState.status = 'authenticated';

    mocks.authState.user = {
      id: 'admin-001',
      role: 'ADMIN',
    };

    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });
  });

  afterEach(() => {
    cleanup();

    queryClient.clear();
  });

  it('should fetch dashboard data for an authenticated Admin', async () => {
    mocks.getAdminDashboard.mockResolvedValueOnce(
      dashboardMock
    );

    const { result } = renderHook(
      () => useAdminDashboard(),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(dashboardMock);

    expect(
      mocks.getAdminDashboard
    ).toHaveBeenCalledTimes(1);

    expect(
      mocks.getAdminDashboard
    ).toHaveBeenCalledWith(expect.any(AbortSignal));
  });

  it.each([
    'TEACHER',
    'STUDENT',
  ] as const)(
    'should not fetch dashboard data for %s',
    (role) => {
      mocks.authState.user.role = role;

      const { result } = renderHook(
        () => useAdminDashboard(),
        { wrapper: Wrapper }
      );

      expect(result.current.fetchStatus).toBe('idle');

      expect(
        mocks.getAdminDashboard
      ).not.toHaveBeenCalled();
    }
  );

  it.each([
    'unauthenticated',
    'restoring',
    'restore-error',
  ])(
    'should not fetch when authentication status is %s',
    (status) => {
      mocks.authState.status = status;

      const { result } = renderHook(
        () => useAdminDashboard(),
        { wrapper: Wrapper }
      );

      expect(result.current.fetchStatus).toBe('idle');

      expect(
        mocks.getAdminDashboard
      ).not.toHaveBeenCalled();
    }
  );

  it('should not fetch when the user ID is missing', () => {
    mocks.authState.user.id = '';

    const { result } = renderHook(
      () => useAdminDashboard(),
      { wrapper: Wrapper }
    );

    expect(result.current.fetchStatus).toBe('idle');

    expect(
      mocks.getAdminDashboard
    ).not.toHaveBeenCalled();
  });

  it('should expose API errors without retrying', async () => {
    const error = new Error(
      'Dashboard request failed'
    );

    mocks.getAdminDashboard.mockRejectedValueOnce(
      error
    );

    const { result } = renderHook(
      () => useAdminDashboard(),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBe(error);

    expect(
      mocks.getAdminDashboard
    ).toHaveBeenCalledTimes(1);
  });

  it('should store dashboard data under a user-specific cache key', async () => {
    mocks.getAdminDashboard.mockResolvedValueOnce(
      dashboardMock
    );

    const { result } = renderHook(
      () => useAdminDashboard(),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(
      queryClient.getQueryData([
        'dashboard',
        'admin',
        'admin-001',
      ])
    ).toEqual(dashboardMock);

    expect(
      queryClient.getQueryData([
        'dashboard',
        'admin',
        'admin-002',
      ])
    ).toBeUndefined();
  });
});