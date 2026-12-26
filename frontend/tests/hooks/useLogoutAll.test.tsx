import type { AxiosAdapter, CreateAxiosDefaults, InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import { AxiosError } from 'axios';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, configure, getConfig, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeAll, afterAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  transport: vi.fn<AxiosAdapter>(),
  config: {
    ENABLE_MOCK_AUTH: false,
    ENABLE_DEBUG: false,
    IS_DEVELOPMENT: true,
    API_BASE_URL: 'http://127.0.0.1:5000/api/v1',
    API_TIMEOUT: 1000,
  },
}));

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  const axios = new Proxy(actual.default, {
    get(target, key, receiver) {
      if (key === 'create') {
        return (options?: CreateAxiosDefaults) => target.create({ ...options, adapter: mocks.transport });
      }
      return Reflect.get(target, key, receiver);
    },
  });
  return { ...actual, default: axios };
});
vi.mock('../../src/config/env', () => ({ env: mocks.config }));

import { useLogoutAll } from '../../src/hooks/useLogoutAll';
import { useLogout } from '../../src/hooks/useLogout';
import { useChangePassword } from '../../src/hooks/useChangePassword';
import { queryClient } from '../../src/lib/query-client';
import { tokenService } from '../../src/services/token.service';
import { tokenRefreshService } from '../../src/services/token-refresh.service';
import { useAuthStore } from '../../src/stores/auth.store';

const previousTimeout = getConfig().asyncUtilTimeout;
beforeAll(() => configure({ asyncUtilTimeout: 10000 }));
afterAll(() => configure({ asyncUtilTimeout: previousTimeout }));

const success = { success: true, message: 'Logged out from all sessions successfully.' };
const passwords = { currentPassword: 'fixture-old', newPassword: 'fixture-new-123456' };
function response(request: InternalAxiosRequestConfig, data: unknown = success, status = 200): AxiosResponse {
  return { config: request, data, status, statusText: String(status), headers: {} };
}
function rejectHttp(request: InternalAxiosRequestConfig, status: number): never {
  throw new AxiosError('fixture secret', undefined, request, undefined, response(request, { message: 'fixture secret' }, status));
}
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => { resolve = r; });
  return { resolve, promise };
}
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
async function signIn(id = 'one') {
  await useAuthStore.getState().setSession({
    user: { id, name: 'Sample', email: 'sample@example.test', role: 'ADMIN' },
    expiresAt: Date.now() + 60_000,
    tokens: { accessToken: `access-${id}`, refreshToken: `refresh-${id}` },
  });
}
beforeEach(async () => {
  mocks.config.ENABLE_MOCK_AUTH = false;
  mocks.transport.mockReset();
  mocks.transport.mockImplementation(async (request) => response(request));
  await signIn();
});
afterEach(async () => {
  mocks.config.ENABLE_MOCK_AUTH = false;
  await useAuthStore.getState().reset();
});

describe('Logout all sessions mutation (mock transport)', { timeout: 30000 }, () => {
  it('confirms revocation and clears local tokens and private query data without another logout call', async () => {
    queryClient.setQueryData(['private'], { id: 'one' });
    const { result } = renderHook(useLogoutAll, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync()).resolves.toEqual(success);
    });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    const request = mocks.transport.mock.calls[0][0];
    expect(request.url).toBe('/auth/logout-all');
    expect(request.headers.get('Authorization')).toBe('Bearer access-one');
    expect(tokenService.hasTokens()).toBe(false);
    expect(queryClient.getQueryData(['private'])).toBeUndefined();
    expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null, sessionEndReason: null });
  });

  it.each([400, 401, 403, 409, 422, 429, 500])('keeps the current session on HTTP %s and does not retry or leak response text', async (status) => {
    queryClient.setQueryData(['private'], { id: 'one' });
    mocks.transport.mockImplementation(async (request) => rejectHttp(request, status));
    const { result } = renderHook(useLogoutAll, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toMatchObject({ statusCode: status, errors: [] });
    });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error?.message).not.toContain('fixture secret');
    expect(result.current.error).not.toHaveProperty('config');
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(tokenService.getAccessToken()).toBe('access-one');
    expect(queryClient.getQueryData(['private'])).toEqual({ id: 'one' });
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it.each([
    ['ECONNABORTED', 'TIMEOUT'],
    ['ERR_NETWORK', 'NETWORK_ERROR'],
  ])('does not replay ambiguous transport failure %s', async (axiosCode, expectedCode) => {
    mocks.transport.mockImplementation(async (request) => {
      throw new AxiosError('fixture secret', axiosCode, request);
    });
    const { result } = renderHook(useLogoutAll, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toMatchObject({ code: expectedCode });
    });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(tokenService.getAccessToken()).toBe('access-one');
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('does not clear local session for a false success response', async () => {
    mocks.transport.mockImplementation(async (request) => response(request, { success: false }));
    const { result } = renderHook(useLogoutAll, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toMatchObject({ code: 'UNKNOWN_ERROR' });
    });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(tokenService.getAccessToken()).toBe('access-one');
  });

  it('does not expose arbitrary successful response fields in mutation data', async () => {
    mocks.transport.mockImplementation(async (request) => response(request, {
      success: true, message: 'fixture secret', extra: { token: 'secret-token' },
    }));
    const { result } = renderHook(useLogoutAll, { wrapper });
    await act(async () => { await expect(result.current.mutateAsync()).resolves.toEqual(success); });
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('rejects an unauthenticated invocation before dispatch', async () => {
    await useAuthStore.getState().logout(null);
    const { result } = renderHook(useLogoutAll, { wrapper });
    await expect(result.current.mutateAsync()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('blocks mock and stale-session calls', async () => {
    const { result } = renderHook(useLogoutAll, { wrapper });
    const previous = tokenService.getSessionId();
    mocks.config.ENABLE_MOCK_AUTH = true;
    await expect(result.current.mutateAsync()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    mocks.config.ENABLE_MOCK_AUTH = false;
    await signIn('two');
    await expect(result.current.mutateAsync(previous)).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('blocks duplicate logout-all, refresh, ordinary logout and password change while revocation is pending', async () => {
    const gate = deferred();
    mocks.transport.mockImplementation(async (request) => { await gate.promise; return response(request); });
    const { result } = renderHook(() => ({ all: useLogoutAll(), logout: useLogout(), change: useChangePassword() }), { wrapper });
    let pending!: Promise<unknown>;
    act(() => { pending = result.current.all.mutateAsync(); });
    await waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));
    await act(async () => {
      await expect(result.current.all.mutateAsync()).rejects.toMatchObject({ code: 'CONFLICT' });
      await expect(result.current.logout.mutateAsync()).rejects.toMatchObject({ code: 'CONFLICT' });
      await expect(result.current.change.mutateAsync(passwords)).rejects.toMatchObject({ code: 'CONFLICT' });
      await expect(tokenRefreshService.refresh()).rejects.toMatchObject({ reason: 'TEMPORARY_FAILURE' });
    });
    expect(tokenService.getAccessToken()).toBe('access-one');
    await act(async () => { gate.resolve(); await pending; });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('waits for an earlier refresh and sends the rotated access token', async () => {
    const gate = deferred();
    mocks.transport.mockImplementation(async (request) => {
      if (request.url === '/auth/refresh') {
        await gate.promise;
        return response(request, { success: true, data: { accessToken: 'rotated', refreshToken: 'rotated-refresh' } });
      }
      return response(request);
    });
    const refresh = tokenRefreshService.refresh();
    const { result } = renderHook(useLogoutAll, { wrapper });
    let pending!: Promise<unknown>;
    act(() => { pending = result.current.mutateAsync(); });
    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    await act(async () => { gate.resolve(); await refresh; await pending; });
    expect(mocks.transport).toHaveBeenCalledTimes(2);
    expect(mocks.transport.mock.calls[1][0].headers.get('Authorization')).toBe('Bearer rotated');
  });

  it('rejects logout-all when ordinary logout is already pending', async () => {
    const gate = deferred();
    mocks.transport.mockImplementation(async (request) => { await gate.promise; return response(request); });
    const { result } = renderHook(() => ({ all: useLogoutAll(), logout: useLogout() }), { wrapper });
    let pending!: Promise<unknown>;
    act(() => { pending = result.current.logout.mutateAsync(); });
    await waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));
    await act(async () => {
      await expect(result.current.all.mutateAsync()).rejects.toMatchObject({ code: 'CONFLICT' });
      await expect(tokenRefreshService.refresh()).rejects.toMatchObject({ reason: 'TEMPORARY_FAILURE' });
      gate.resolve();
      await pending;
    });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(mocks.transport.mock.calls[0][0].url).toBe('/auth/logout');
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('rejects logout-all when password change is already pending', async () => {
    const gate = deferred();
    mocks.transport.mockImplementation(async (request) => { await gate.promise; return response(request); });
    const { result } = renderHook(() => ({ all: useLogoutAll(), change: useChangePassword() }), { wrapper });
    let pending!: Promise<unknown>;
    act(() => { pending = result.current.change.mutateAsync(passwords); });
    await waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));
    await act(async () => {
      await expect(result.current.all.mutateAsync()).rejects.toMatchObject({ code: 'CONFLICT' });
      await expect(tokenRefreshService.refresh()).rejects.toMatchObject({ reason: 'TEMPORARY_FAILURE' });
      gate.resolve();
      await pending;
    });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(mocks.transport.mock.calls[0][0].url).toBe('/auth/change-password');
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('does not dispatch logout-all if an earlier refresh invalidates the session', async () => {
    const gate = deferred();
    mocks.transport.mockImplementation(async (request) => { await gate.promise; rejectHttp(request, 401); });
    const refresh = tokenRefreshService.refresh();
    const refreshRejected = expect(refresh).rejects.toMatchObject({ reason: 'INVALID_SESSION' });
    const { result } = renderHook(useLogoutAll, { wrapper });
    let pending!: Promise<unknown>;
    act(() => { pending = result.current.mutateAsync(); });
    const rejected = expect(pending).rejects.toMatchObject({ code: 'CANCELLED' });
    await waitFor(() => expect(result.current.isPending).toBe(true));
    await act(async () => { gate.resolve(); await refreshRejected; await rejected; });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(mocks.transport.mock.calls[0][0].url).toBe('/auth/refresh');
    expect(tokenService.hasTokens()).toBe(false);
    expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', sessionEndReason: 'expired' });
  });

  it.each([200, 401])('does not clear a newer session after the old request finishes with %i', async (status) => {
    const gate = deferred();
    mocks.transport.mockImplementation(async (request) => {
      await gate.promise;
      if (status === 401) rejectHttp(request, 401);
      return response(request);
    });
    const { result } = renderHook(useLogoutAll, { wrapper });
    let pending!: Promise<unknown>;
    act(() => { pending = result.current.mutateAsync(); });
    const rejected = expect(pending).rejects.toMatchObject({ code: 'CANCELLED' });
    await waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));
    await act(async () => { await signIn('two'); queryClient.setQueryData(['private'], { id: 'two' }); gate.resolve(); await rejected; });
    expect(tokenService.getAccessToken()).toBe('access-two');
    expect(queryClient.getQueryData(['private'])).toEqual({ id: 'two' });
  });

  it('releases refresh lock after a failed response', async () => {
    mocks.transport.mockImplementation(async (request) => {
      if (request.url === '/auth/logout-all') rejectHttp(request, 500);
      return response(request, { success: true, data: { accessToken: 'fresh-access', refreshToken: 'fresh-refresh' } });
    });
    const { result } = renderHook(useLogoutAll, { wrapper });
    await act(async () => { await expect(result.current.mutateAsync()).rejects.toMatchObject({ code: 'SERVER_ERROR' }); });
    await expect(tokenRefreshService.refresh()).resolves.toBe('fresh-access');
    expect(tokenService.getAccessToken()).toBe('fresh-access');
    expect(mocks.transport).toHaveBeenCalledTimes(2);
  });

  it('releases the lock after a failed response, allowing manual retry', async () => {
    mocks.transport.mockImplementationOnce(async (request) => rejectHttp(request, 500));
    const { result } = renderHook(useLogoutAll, { wrapper });
    await act(async () => { await expect(result.current.mutateAsync()).rejects.toMatchObject({ code: 'SERVER_ERROR' }); });
    await act(async () => { await expect(result.current.mutateAsync()).resolves.toEqual(success); });
    expect(mocks.transport).toHaveBeenCalledTimes(2);
  });
});
