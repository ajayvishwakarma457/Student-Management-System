import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useLogout } from '../../src/hooks/useLogout';
import type { LogoutResult } from '../../src/hooks/useLogout';
import { tokenService } from '../../src/services/token.service';
import { useAuthStore } from '../../src/stores/auth.store';
import { ROLES } from '../../src/constants/roles';

const { mockEnv, mockLogout, mockBegin, mockEnd, client } = vi.hoisted(() => ({
  mockEnv: { ENABLE_MOCK_AUTH: false, IS_DEVELOPMENT: true },
  mockLogout: vi.fn(), mockBegin: vi.fn(), mockEnd: vi.fn(),
  client: { current: null as unknown },
}));
vi.mock('../../src/config/env', () => ({ env: mockEnv }));
vi.mock('../../src/services/auth.service', () => ({ authApiService: { logout: mockLogout } }));
vi.mock('../../src/services/token-refresh.service', () => ({ tokenRefreshService: { beginLogout: mockBegin, endLogout: mockEnd } }));
vi.mock('../../src/lib/query-client', () => ({ get queryClient() { return client.current; } }));

const user = { id: 'admin-1', name: 'Admin', email: 'admin@example.com', role: ROLES.ADMIN };
const teacher = { id: 'teacher-1', name: 'Teacher', email: 'teacher@example.com', role: ROLES.TEACHER };
const tokens = { accessToken: 'access-test', refreshToken: 'refresh-test' };
const newTokens = { accessToken: 'access-new', refreshToken: 'refresh-new' };
const response = { success: true, message: 'Logged out' };
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}

describe('useLogout', () => {
  let queryClient: QueryClient;
  let previousOnline: boolean;
  function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  async function runLogout() {
    const { result } = renderHook(() => useLogout(), { wrapper });
    let outcome: LogoutResult | undefined;
    await act(async () => { outcome = await result.current.mutateAsync(); });
    return outcome;
  }
  beforeEach(async () => {
    previousOnline = onlineManager.isOnline();
    onlineManager.setOnline(true);
    mockEnv.ENABLE_MOCK_AUTH = false;
    mockLogout.mockReset().mockResolvedValue(response);
    mockBegin.mockReset().mockResolvedValue(undefined);
    mockEnd.mockReset();
    queryClient = new QueryClient({ defaultOptions: { mutations: { retry: 3 } } });
    client.current = queryClient;
    await useAuthStore.getState().setSession({ user, tokens, expiresAt: Date.now() + 60000 });
  });
  afterEach(async () => {
    cleanup();
    await useAuthStore.getState().reset();
    queryClient.clear();
    onlineManager.setOnline(previousOnline);
  });
  it('confirms successful server logout', async () => {
    expect(await runLogout()).toEqual({ serverRevocation: 'confirmed' });
  });
  it('sends the current refresh token', async () => {
    await runLogout();
    expect(mockLogout).toHaveBeenCalledExactlyOnceWith({ refreshToken: tokens.refreshToken });
  });
  it('clears the access token', async () => {
    await runLogout();
    expect(tokenService.getAccessToken()).toBeNull();
  });
  it('clears the refresh token', async () => {
    await runLogout();
    expect(tokenService.getRefreshToken()).toBeNull();
  });
  it('clears authentication state', async () => {
    await runLogout();
    expect(useAuthStore.getState()).toMatchObject({ user: null, status: 'unauthenticated', expiresAt: null, sessionEndReason: 'logout' });
  });
  it('clears previous query data', async () => {
    queryClient.setQueryData(['private'], { owner: user.id });
    await runLogout();
    expect(queryClient.getQueryData(['private'])).toBeUndefined();
  });
  it('logs out locally in mock mode', async () => {
    mockEnv.ENABLE_MOCK_AUTH = true;
    await useAuthStore.getState().setSession({ user, expiresAt: Date.now() + 60000 });
    expect(await runLogout()).toEqual({ serverRevocation: 'not-required' });
    expect(mockLogout).not.toHaveBeenCalled();
    expect(mockBegin).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
  it('cleans up when refresh token is missing', async () => {
    tokenService.clearTokens();
    expect(await runLogout()).toEqual({ serverRevocation: 'unconfirmed' });
    expect(mockLogout).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
  it('skips backend logout for unauthenticated users', async () => {
    await useAuthStore.getState().logout();
    expect(await runLogout()).toEqual({ serverRevocation: 'not-required' });
    expect(mockLogout).not.toHaveBeenCalled();
  });
  it('cleans up after server failure', async () => {
    mockLogout.mockRejectedValue(new Error('Server error'));
    expect(await runLogout()).toEqual({ serverRevocation: 'unconfirmed' });
    expect(tokenService.hasTokens()).toBe(false);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
  it('handles network failure without exposing the original error', async () => {
    mockLogout.mockRejectedValue(new Error('Network error'));
    expect(await runLogout()).toEqual({ serverRevocation: 'unconfirmed' });
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
  it('deduplicates concurrent logout calls', async () => {
    const pending = deferred<typeof response>();
    mockLogout.mockReturnValue(pending.promise);
    const first = renderHook(() => useLogout(), { wrapper });
    const second = renderHook(() => useLogout(), { wrapper });
    let a!: Promise<LogoutResult>;
    let b!: Promise<LogoutResult>;
    act(() => { a = first.result.current.mutateAsync(); b = second.result.current.mutateAsync(); });
    await waitFor(() => expect(queryClient.isMutating({ mutationKey: ['auth', 'logout'] })).toBe(2));
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    await act(async () => { pending.resolve(response); expect(await Promise.all([a, b])).toEqual([{ serverRevocation: 'confirmed' }, { serverRevocation: 'confirmed' }]); });
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
  it('preserves a new session and its cache during old logout', async () => {
    const pending = deferred<typeof response>();
    mockLogout.mockReturnValue(pending.promise);
    const { result } = renderHook(() => useLogout(), { wrapper });
    let operation!: Promise<LogoutResult>;
    act(() => { operation = result.current.mutateAsync(); });
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    await act(async () => {
      await useAuthStore.getState().setSession({ user: teacher, tokens: newTokens, expiresAt: Date.now() + 60000 });
      queryClient.setQueryData(['private'], teacher.id);
      pending.resolve(response);
      await operation;
    });
    expect(useAuthStore.getState().user).toEqual(teacher);
    expect(tokenService.getRefreshToken()).toBe(newTokens.refreshToken);
    expect(queryClient.getQueryData(['private'])).toBe(teacher.id);
  });
  it('releases the logout lock even when coordination fails', async () => {
    const sessionId = tokenService.getSessionId();
    mockBegin.mockRejectedValue(new Error('Coordination failed'));
    expect(await runLogout()).toEqual({ serverRevocation: 'unconfirmed' });
    expect(mockEnd).toHaveBeenCalledExactlyOnceWith(sessionId);
    expect(mockLogout).not.toHaveBeenCalled();
  });
  it('executes offline and overrides mutation retry defaults', async () => {
    onlineManager.setOnline(false);
    mockLogout.mockRejectedValue(new Error('Offline'));
    expect(await runLogout()).toEqual({ serverRevocation: 'unconfirmed' });
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
  it('clears local authentication if pending refresh invalidates tokens during logout', async () => {
    mockBegin.mockImplementation(async () => { tokenService.clearTokens(); });
    expect(await runLogout()).toEqual({ serverRevocation: 'unconfirmed' });
    expect(mockLogout).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().user).toBeNull();
  });

  // Concurrent session regression coverage.
  async function switchToTeacher() {
    await useAuthStore.getState().setSession({
      user: teacher, tokens: newTokens, expiresAt: Date.now() + 60000,
    });
    queryClient.setQueryData(['private'], teacher.id);
  }

  function expectTeacherSession() {
    expect(useAuthStore.getState()).toMatchObject({ user: teacher, status: 'authenticated' });
    expect(tokenService.getAccessToken()).toBe(newTokens.accessToken);
    expect(tokenService.getRefreshToken()).toBe(newTokens.refreshToken);
    expect(queryClient.getQueryData(['private'])).toBe(teacher.id);
  }

  it('skips the old API call if login changes during logout coordination', async () => {
    const pending = deferred<void>();
    const oldId = tokenService.getSessionId();
    mockBegin.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useLogout(), { wrapper });
    let operation!: Promise<LogoutResult>;
    act(() => { operation = result.current.mutateAsync(); });
    await waitFor(() => expect(mockBegin).toHaveBeenCalledWith(oldId));
    await act(async () => {
      await switchToTeacher();
      pending.resolve(undefined);
      expect(await operation).toEqual({ serverRevocation: 'unconfirmed' });
    });
    expect(mockLogout).not.toHaveBeenCalled();
    expectTeacherSession();
  });

  it('preserves the new access token and session identity after old logout succeeds', async () => {
    const pending = deferred<typeof response>();
    mockLogout.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useLogout(), { wrapper });
    let operation!: Promise<LogoutResult>;
    act(() => { operation = result.current.mutateAsync(); });
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    await act(async () => { await switchToTeacher(); });
    const newId = tokenService.getSessionId();
    await act(async () => {
      pending.resolve(response);
      expect(await operation).toEqual({ serverRevocation: 'confirmed' });
    });
    expect(tokenService.getSessionId()).toBe(newId);
    expectTeacherSession();
  });

  it.each([
    ['server failure', Object.assign(new Error('Server error'), { response: { status: 500 } })],
    ['network failure', new Error('Network error')],
    ['unauthorized response', Object.assign(new Error('Unauthorized'), { response: { status: 401 } })],
  ])('preserves the new session after old logout encounters %s', async (_label, error) => {
    const pending = deferred<void>();
    mockLogout.mockImplementationOnce(async () => { await pending.promise; throw error; });
    const { result } = renderHook(() => useLogout(), { wrapper });
    let operation!: Promise<LogoutResult>;
    act(() => { operation = result.current.mutateAsync(); });
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    await act(async () => { await switchToTeacher(); });
    const newId = tokenService.getSessionId();
    await act(async () => {
      pending.resolve(undefined);
      expect(await operation).toEqual({ serverRevocation: 'unconfirmed' });
    });
    expect(tokenService.getSessionId()).toBe(newId);
    expectTeacherSession();
  });

  it('preserves newly cached data when old coordination fails', async () => {
    const pending = deferred<void>();
    mockBegin.mockImplementationOnce(async () => { await pending.promise; throw new Error('Coordination failed'); });
    const { result } = renderHook(() => useLogout(), { wrapper });
    let operation!: Promise<LogoutResult>;
    act(() => { operation = result.current.mutateAsync(); });
    await waitFor(() => expect(mockBegin).toHaveBeenCalledTimes(1));
    await act(async () => {
      await switchToTeacher();
      pending.resolve(undefined);
      expect(await operation).toEqual({ serverRevocation: 'unconfirmed' });
    });
    expect(mockLogout).not.toHaveBeenCalled();
    expectTeacherSession();
  });

  it.each([true, false])('isolates concurrent logout operations and lock release (old finishes first: %s)', async (oldFirst) => {
    const oldPending = deferred<typeof response>();
    const newPending = deferred<typeof response>();
    mockLogout.mockReturnValueOnce(oldPending.promise).mockReturnValueOnce(newPending.promise);
    const oldId = tokenService.getSessionId();
    const first = renderHook(() => useLogout(), { wrapper });
    let a!: Promise<LogoutResult>;
    let b!: Promise<LogoutResult>;
    act(() => { a = first.result.current.mutateAsync(); });
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    await act(async () => { await switchToTeacher(); });
    const newId = tokenService.getSessionId();
    const second = renderHook(() => useLogout(), { wrapper });
    act(() => { b = second.result.current.mutateAsync(); });
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(2));
    expect(mockLogout).toHaveBeenNthCalledWith(1, { refreshToken: tokens.refreshToken });
    expect(mockLogout).toHaveBeenNthCalledWith(2, { refreshToken: newTokens.refreshToken });
    expect(mockBegin.mock.calls).toEqual([[oldId], [newId]]);
    if (oldFirst) {
      await act(async () => { oldPending.resolve(response); await a; });
      expectTeacherSession();
      expect(mockEnd.mock.calls).toEqual([[oldId]]);
      await act(async () => { newPending.resolve(response); await b; });
    } else {
      await act(async () => { newPending.resolve(response); await b; });
      expect(mockEnd.mock.calls).toEqual([[newId]]);
      await act(async () => { oldPending.resolve(response); await a; });
    }
    expect(mockEnd.mock.calls).toEqual(oldFirst ? [[oldId], [newId]] : [[newId], [oldId]]);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(tokenService.hasTokens()).toBe(false);
    expect(queryClient.getQueryData(['private'])).toBeUndefined();
  });

  // Network failure handling: verify complete local cleanup for each failure.
  describe('Network failure handling', () => {
    const failures = [
      { label: 'offline', code: 'ERR_NETWORK', status: undefined, offline: true },
      { label: 'timeout', code: 'ECONNABORTED', status: undefined, offline: false },
      { label: 'HTTP 500', code: 'ERR_BAD_RESPONSE', status: 500, offline: false },
      { label: 'HTTP 503', code: 'ERR_BAD_RESPONSE', status: 503, offline: false },
      { label: 'HTTP 401', code: 'ERR_BAD_REQUEST', status: 401, offline: false },
      { label: 'HTTP 403', code: 'ERR_BAD_REQUEST', status: 403, offline: false },
      { label: 'HTTP 429', code: 'ERR_BAD_REQUEST', status: 429, offline: false },
    ];

    it.each(failures)('cleans up locally after $label without retrying', async ({ code, status, offline }) => {
      const sessionId = tokenService.getSessionId();
      onlineManager.setOnline(!offline);
      queryClient.setQueryData(['private'], { owner: user.id });
      mockLogout.mockRejectedValueOnce(Object.assign(new Error('Logout request failed'), {
        isAxiosError: true,
        code,
        response: status === undefined ? undefined : { status },
      }));

      expect(await runLogout()).toEqual({ serverRevocation: 'unconfirmed' });
      expect(mockLogout).toHaveBeenCalledExactlyOnceWith({ refreshToken: tokens.refreshToken });
      expect(tokenService.getAccessToken()).toBeNull();
      expect(tokenService.getRefreshToken()).toBeNull();
      expect(useAuthStore.getState()).toMatchObject({
        user: null, status: 'unauthenticated', expiresAt: null, sessionEndReason: 'logout',
      });
      expect(queryClient.getQueryData(['private'])).toBeUndefined();
      expect(mockEnd).toHaveBeenCalledExactlyOnceWith(sessionId);
    });

    it('does not expose token-bearing API errors in the logout result or mutation state', async () => {
      const error = Object.assign(new Error(`Sensitive error: ${tokens.accessToken}`), {
        isAxiosError: true,
        config: {
          headers: { Authorization: `Bearer ${tokens.accessToken}` },
          data: JSON.stringify({ refreshToken: tokens.refreshToken }),
        },
        response: { status: 500, data: { secret: tokens.refreshToken } },
      });
      mockLogout.mockRejectedValueOnce(error);
      const { result } = renderHook(() => useLogout(), { wrapper });
      let outcome: LogoutResult | undefined;
      await act(async () => { outcome = await result.current.mutateAsync(); });

      expect(outcome).toEqual({ serverRevocation: 'unconfirmed' });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.error).toBeNull();
      expect(result.current.failureReason).toBeNull();
      expect(result.current.data).toEqual({ serverRevocation: 'unconfirmed' });
      const exposed = JSON.stringify({ outcome, data: result.current.data, error: result.current.error, failureReason: result.current.failureReason });
      expect(exposed).not.toContain(tokens.accessToken);
      expect(exposed).not.toContain(tokens.refreshToken);
      expect(tokenService.hasTokens()).toBe(false);
      expect(mockLogout).toHaveBeenCalledTimes(1);
    });
  });
});
