import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  cleanup,
  renderHook,
  waitFor,
} from '@testing-library/react';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import type { ReactNode } from 'react';

import { useCurrentUser } from
  '../../src/hooks/useCurrentUser';

import { tokenService } from
  '../../src/services/token.service';

import { ROLES } from
  '../../src/constants/roles';

import type {
  AuthStatus,
  AuthUser,
} from '../../src/types/auth.types';

// ==========================================
// Test Mocks
// ==========================================

const {
  mockEnv,
  mockAuthState,
  mockGetCurrentUser,
} = vi.hoisted(() => ({
  mockEnv: {
    ENABLE_MOCK_AUTH: false,
  },

  mockAuthState: {
    status: 'authenticated' as AuthStatus,
  },

  mockGetCurrentUser: vi.fn(),
}));

vi.mock('../../src/config/env', () => ({
  env: mockEnv,
}));

vi.mock('../../src/stores/auth.store', () => ({
  useAuthStore: (
    selector: (state: typeof mockAuthState) => unknown
  ) => selector(mockAuthState),
}));

vi.mock('../../src/services/auth.service', () => ({
  authApiService: {
    getCurrentUser: mockGetCurrentUser,
  },
}));

// ==========================================
// Test Fixtures
// ==========================================

const validUser: AuthUser = {
  id: 'user-101',
  name: 'Admin User',
  email: 'admin@example.com',
  role: ROLES.ADMIN,
};

const initialTokens = {
  accessToken: 'initial-access-token',
  refreshToken: 'initial-refresh-token',
};

const newSessionTokens = {
  accessToken: 'new-session-access-token',
  refreshToken: 'new-session-refresh-token',
};

// ==========================================
// Deferred Promise Utility
// ==========================================

function createDeferred<T>() {
  let resolve!: (value: T) => void;

  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return {
    promise,
    resolve,
  };
}

// ==========================================
// Current User Hook Tests
// ==========================================

describe('useCurrentUser', () => {
  let queryClient: QueryClient;

  function wrapper({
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

  beforeEach(() => {
    mockEnv.ENABLE_MOCK_AUTH = false;
    mockAuthState.status = 'authenticated';

    mockGetCurrentUser.mockReset();
    mockGetCurrentUser.mockResolvedValue(validUser);

    tokenService.clearTokens();
    tokenService.setTokens(initialTokens);

    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          refetchOnWindowFocus: false,
          refetchOnReconnect: false,
        },
      },
    });
  });

  afterEach(async () => {
    cleanup();

    await queryClient.cancelQueries();

    queryClient.clear();

    tokenService.clearTokens();

    vi.restoreAllMocks();
  });

  // ========================================
  // Test 1: Successful User Retrieval
  // ========================================

  it('should retrieve the authenticated user', async () => {
    const sessionId = tokenService.getSessionId();

    const { result } = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual({
      user: validUser,
      sessionId,
    });

    expect(mockGetCurrentUser)
      .toHaveBeenCalledTimes(1);
  });

  // ========================================
  // Test 2: Mock Mode Protection
  // ========================================

  it('should disable the query in mock mode', () => {
    mockEnv.ENABLE_MOCK_AUTH = true;

    const { result } = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    expect(result.current.fetchStatus).toBe('idle');

    expect(mockGetCurrentUser)
      .not.toHaveBeenCalled();
  });

  // ========================================
  // Test 3: Unauthenticated User
  // ========================================

  it('should disable the query for an unauthenticated user', () => {
    mockAuthState.status = 'unauthenticated';

    const { result } = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    expect(result.current.fetchStatus).toBe('idle');

    expect(mockGetCurrentUser)
      .not.toHaveBeenCalled();
  });

  // ========================================
  // Test 4: Missing Authentication Tokens
  // ========================================

  it('should disable the query without authentication tokens', () => {
    tokenService.clearTokens();

    const { result } = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    expect(result.current.fetchStatus).toBe('idle');

    expect(mockGetCurrentUser)
      .not.toHaveBeenCalled();
  });

  // ========================================
  // Test 5: Session-Specific Query Keys
  // ========================================

  it('should isolate query data by session ID', async () => {
    const firstSessionId =
      tokenService.getSessionId();

    const { result, rerender } = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(
      queryClient.getQueryData([
        'auth',
        'current-user',
        firstSessionId,
      ])
    ).toEqual({
      user: validUser,
      sessionId: firstSessionId,
    });

    const newUser: AuthUser = {
      ...validUser,
      id: 'user-202',
      name: 'Teacher User',
      email: 'teacher@example.com',
      role: ROLES.TEACHER,
    };

    mockGetCurrentUser.mockResolvedValue(newUser);

    act(() => {
      tokenService.setTokens(newSessionTokens);
    });

    const secondSessionId =
      tokenService.getSessionId();

    rerender();

    await waitFor(() => {
      expect(result.current.data).toEqual({
        user: newUser,
        sessionId: secondSessionId,
      });
    });

    expect(secondSessionId)
      .not.toBe(firstSessionId);

    expect(mockGetCurrentUser)
      .toHaveBeenCalledTimes(2);
  });

  // ========================================
  // Test 6: Stale Session Protection
  // ========================================

  it('should reject a response from an old session', async () => {
    const deferred = createDeferred<AuthUser>();
    const sessionId = tokenService.getSessionId();
    const queryKey = ['auth', 'current-user', sessionId];

    mockGetCurrentUser.mockReturnValue(deferred.promise);

    // Observe the original query independently of React rerenders.
    const errors: unknown[] = [];
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.query.queryKey[0] === 'auth' &&
        event.query.queryKey[1] === 'current-user' &&
        event.query.queryKey[2] === sessionId &&
        event.action.type === 'error'
      ) {
        errors.push(event.query.state.error);
      }
    });

    try {
      renderHook(() => ({ ...useCurrentUser() }), { wrapper });

      await waitFor(() => {
        expect(mockGetCurrentUser).toHaveBeenCalledTimes(1);
      });

      tokenService.setTokens(newSessionTokens);
      mockGetCurrentUser.mockResolvedValue({
        ...validUser,
        id: 'user-202',
      });

      await act(async () => {
        deferred.resolve(validUser);
      });

      await waitFor(() => {
        expect(errors).toContainEqual(
          new Error('Authentication session changed.')
        );
      });

      expect(queryClient.getQueryData(queryKey)).toBeUndefined();
      expect(tokenService.getAccessToken()).toBe(
        newSessionTokens.accessToken
      );
    } finally {
      unsubscribe();
    }
  });

  // ========================================
  // Test 7: Request Cancellation
  // ========================================

  it('should abort the request when the query is cancelled', async () => {
    const deferred = createDeferred<AuthUser>();

    mockGetCurrentUser.mockReturnValue(
      deferred.promise
    );

    const sessionId =
      tokenService.getSessionId();

    renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    await waitFor(() => {
      expect(mockGetCurrentUser)
        .toHaveBeenCalledTimes(1);
    });

    const signal = mockGetCurrentUser
      .mock.calls[0][0] as AbortSignal;

    expect(signal.aborted).toBe(false);

    await act(async () => {
      await queryClient.cancelQueries({
        queryKey: [
          'auth',
          'current-user',
          sessionId,
        ],
      });
    });

    expect(signal.aborted).toBe(true);

    await act(async () => {
      deferred.resolve(validUser);
    });

    expect(
      queryClient.getQueryData([
        'auth',
        'current-user',
        sessionId,
      ])
    ).toBeUndefined();
  });

  // ========================================
  // Test 8: Query Freshness
  // ========================================

  it('should reuse fresh data within the stale time', async () => {
    const firstHook = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    await waitFor(() => {
      expect(firstHook.result.current.isSuccess)
        .toBe(true);
    });

    expect(firstHook.result.current.isStale)
      .toBe(false);

    const secondHook = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    await waitFor(() => {
      expect(secondHook.result.current.isSuccess)
        .toBe(true);
    });

    expect(secondHook.result.current.data)
      .toEqual(firstHook.result.current.data);

    expect(secondHook.result.current.isStale)
      .toBe(false);

    expect(mockGetCurrentUser)
      .toHaveBeenCalledTimes(1);
  });

  // ========================================
  // Test 9: Automatic Retry Protection
  // ========================================

  it('should not retry a failed API request', async () => {
    const error = new Error('Network error');

    // Set a conflicting default to verify
    // the hook overrides it with retry: false.
    queryClient.setDefaultOptions({
      queries: {
        retry: 3,
      },
    });

    mockGetCurrentUser.mockRejectedValue(error);

    const { result } = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBe(error);

    expect(result.current.failureCount).toBe(1);

    expect(mockGetCurrentUser)
      .toHaveBeenCalledTimes(1);
  });

  // ========================================
  // Test 10: Background Refetch
  // ========================================

  it('should retrieve updated user information during refetch', async () => {
    const { result } = renderHook(
      () => ({ ...useCurrentUser() }),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    const updatedUser: AuthUser = {
      ...validUser,
      name: 'Updated Admin User',
      email: 'updated-admin@example.com',
    };

    const deferred = createDeferred<AuthUser>();

    mockGetCurrentUser.mockReturnValue(
      deferred.promise
    );

    let refetchPromise: Promise<unknown> | undefined;

    act(() => {
      refetchPromise = result.current.refetch();
    });

    await waitFor(() => {
      expect(result.current.isRefetching).toBe(true);
    });

    expect(result.current.data?.user)
      .toEqual(validUser);

    await act(async () => {
      deferred.resolve(updatedUser);

      await refetchPromise;
    });

    await waitFor(() => {
      expect(result.current.data?.user)
        .toEqual(updatedUser);

      expect(result.current.isRefetching)
        .toBe(false);
    });

    expect(mockGetCurrentUser)
      .toHaveBeenCalledTimes(2);
  });
});