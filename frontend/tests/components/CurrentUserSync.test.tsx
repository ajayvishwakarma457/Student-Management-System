import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import CurrentUserSync from '../../src/components/auth/CurrentUserSync';
import { useAuthStore } from '../../src/stores/auth.store';
import { tokenService } from '../../src/services/token.service';
import { queryClient } from '../../src/lib/query-client';
import type { AuthUser } from '../../src/types/auth.types';

const { mockEnv, mockGetCurrentUser } = vi.hoisted(() => ({
  mockEnv: { API_BASE_URL: 'http://localhost:5000/api/v1', API_TIMEOUT: 15000,
    ENABLE_MOCK_AUTH: false, ENABLE_DEBUG: false, IS_DEVELOPMENT: true },
  mockGetCurrentUser: vi.fn(),
}));
vi.mock('../../src/config/env', () => ({ env: mockEnv }));
vi.mock('../../src/services/auth.service', () => ({
  authApiService: { getCurrentUser: mockGetCurrentUser },
}));

const admin: AuthUser = { id: 'admin-001', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' };
const updated: AuthUser = { ...admin, name: 'Updated Admin' };
const teacher: AuthUser = { id: 'teacher-001', name: 'Teacher', email: 'teacher@example.com', role: 'TEACHER' };
const tokens = { accessToken: 'test-access', refreshToken: 'test-refresh' };
const nextTokens = { accessToken: 'next-access', refreshToken: 'next-refresh' };
const key = (id = tokenService.getSessionId()) => ['auth', 'current-user', id];
function deferred() {
  let resolve!: (user: AuthUser) => void;
  const promise = new Promise<AuthUser>(res => { resolve = res; });
  return { promise, resolve };
}
async function login(user = admin, jwt = tokens) {
  await useAuthStore.getState().setSession({ user, tokens: jwt, expiresAt: Date.now() + 900000 });
}
function mount() {
  return render(<QueryClientProvider client={queryClient}><CurrentUserSync /></QueryClientProvider>);
}

describe('CurrentUserSync integration', () => {
  beforeEach(async () => {
    mockEnv.ENABLE_MOCK_AUTH = false;
    mockGetCurrentUser.mockReset();
    await useAuthStore.getState().reset();
    await login();
    mockGetCurrentUser.mockResolvedValue(updated);
  });
  afterEach(async () => {
    cleanup();
    mockEnv.ENABLE_MOCK_AUTH = false;
    await useAuthStore.getState().reset();
    vi.restoreAllMocks();
  });
  it('synchronizes the authenticated user', async () => {
    mount();
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(updated));
    expect(tokenService.getAccessToken()).toBe(tokens.accessToken);
  });
  it('does not synchronize in mock mode', async () => {
    await useAuthStore.getState().reset();
    mockEnv.ENABLE_MOCK_AUTH = true;
    await login();
    mount();
    expect(mockGetCurrentUser).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toEqual(admin);
  });
  it('does not update the user while loading', async () => {
    const pending = deferred();
    mockGetCurrentUser.mockReturnValue(pending.promise);
    mount();
    await waitFor(() => expect(queryClient.getQueryState(key())?.fetchStatus).toBe('fetching'));
    expect(useAuthStore.getState().user).toEqual(admin);
    await act(async () => { pending.resolve(updated); });
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(updated));
  });
  it('preserves the session on network failure', async () => {
    mockGetCurrentUser.mockRejectedValue(new Error('Network error'));
    mount();
    await waitFor(() => expect(queryClient.getQueryState(key())?.status).toBe('error'));
    expect(useAuthStore.getState().user).toEqual(admin);
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(tokenService.getRefreshToken()).toBe(tokens.refreshToken);
  });
  it('expires the session when the server reports a changed role', async () => {
    mockGetCurrentUser.mockResolvedValue({ ...admin, role: 'TEACHER' });
    mount();
    await waitFor(() => expect(useAuthStore.getState().status).toBe('unauthenticated'));
    expect(useAuthStore.getState().sessionEndReason).toBe('expired');
    expect(useAuthStore.getState().user).toBeNull();
    expect(tokenService.hasTokens()).toBe(false);
  });
  it('does not restore a user after logout during a request', async () => {
    const pending = deferred();
    mockGetCurrentUser.mockReturnValue(pending.promise);
    mount();
    await waitFor(() => expect(mockGetCurrentUser).toHaveBeenCalledTimes(1));
    const signal = mockGetCurrentUser.mock.calls[0][0] as AbortSignal;
    await act(async () => { await useAuthStore.getState().logout(); });
    expect(signal.aborted).toBe(true);
    await act(async () => { pending.resolve(updated); });
    expect(useAuthStore.getState().user).toBeNull();
    expect(tokenService.hasTokens()).toBe(false);
  });
  it('does not apply an old response after switching accounts', async () => {
    const pending = deferred();
    mockGetCurrentUser.mockReturnValueOnce(pending.promise).mockResolvedValue(teacher);
    mount();
    await waitFor(() => expect(mockGetCurrentUser).toHaveBeenCalledTimes(1));
    const oldSignal = mockGetCurrentUser.mock.calls[0][0] as AbortSignal;
    await act(async () => { await login(teacher, nextTokens); });
    await waitFor(() => expect(queryClient.getQueryData(key())).toEqual({ user: teacher, sessionId: tokenService.getSessionId() }));
    expect(oldSignal.aborted).toBe(true);
    await act(async () => { pending.resolve(updated); });
    expect(useAuthStore.getState().user).toEqual(teacher);
    expect(tokenService.getAccessToken()).toBe(nextTokens.accessToken);
  });
  it('does not change store state for identical user information', async () => {
    mockGetCurrentUser.mockResolvedValue({ ...admin });
    const original = useAuthStore.getState().user;
    const listener = vi.fn();
    const unsubscribe = useAuthStore.subscribe(listener);
    try {
      mount();
      await waitFor(() => expect(queryClient.getQueryState(key())?.status).toBe('success'));
      // Flush the query notification and component effect before asserting.
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      expect(useAuthStore.getState().user).toBe(original);
      expect(listener).not.toHaveBeenCalled();
    } finally { unsubscribe(); }
  });
});
