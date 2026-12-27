import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig, type CreateAxiosDefaults } from 'axios';

const mocks = vi.hoisted(() => ({
  transport: vi.fn<AxiosAdapter>(),
  env: { ENABLE_MOCK_AUTH: false, ENABLE_DEBUG: false, IS_DEVELOPMENT: true,
    API_BASE_URL: 'http://localhost:5000/api/v1', API_TIMEOUT: 1000 },
}));
vi.mock('../../src/config/env', () => ({ env: mocks.env }));
vi.mock('axios', async (load) => {
  const actual = await load<typeof import('axios')>();
  return { ...actual, default: new Proxy(actual.default, {
    get(target, key, receiver) {
      if (key === 'create') return (options?: CreateAxiosDefaults) =>
        target.create({ ...options, adapter: mocks.transport });
      return Reflect.get(target, key, receiver);
    },
  }) };
});

import { browserSessionService as session } from '../../src/services/browser-session.service';
import { browserAuthCoordinator as coordinator, BROWSER_AUTH_STORAGE_KEY } from '../../src/services/browser-auth-coordinator.service';
import { useAuthStore } from '../../src/stores/auth.store';
import { tokenService } from '../../src/services/token.service';
import { apiClient } from '../../src/lib/axios';
import AuthProvider from '../../src/providers/AuthProvider';
import ProtectedRoute from '../../src/routes/ProtectedRoute';
import { authApiService } from '../../src/services/auth.service';

const user = { id: 'admin-1', name: 'Test Admin', email: 'admin@example.com', role: 'ADMIN' };
const credentials = { email: user.email, password: 'test-only' };
let tail: Promise<unknown>;
let access = 'fresh-access';
let refreshStatus = 200;
let meUser = user;
const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');

function reply(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse {
  return { config, data, status, statusText: String(status), headers: {} };
}
function reject(config: InternalAxiosRequestConfig, status: number): never {
  throw new AxiosError('Test rejection', undefined, config, undefined, reply(config, {}, status));
}
beforeEach(async () => {
  await useAuthStore.getState().reset();
  window.localStorage.clear();
  mocks.env.ENABLE_MOCK_AUTH = false;
  refreshStatus = 200;
  meUser = user;
  access = 'fresh-access';
  tail = Promise.resolve();
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request: (_name: string, _options: unknown, callback: () => Promise<unknown>) => {
      const next = tail.then(callback);
      tail = next.catch(() => undefined);
      return next;
    },
  } });
  mocks.transport.mockReset();
  mocks.transport.mockImplementation(async (config) => {
    switch (config.url) {
      case '/auth/browser/login':
        expect(config.withCredentials).toBe(true);
        return reply(config, { success: true, data: { user, accessToken: 'login-access' } });
      case '/auth/browser/refresh':
        expect(config.withCredentials).toBe(true);
        expect(config.headers.has('Authorization')).toBe(false);
        if (refreshStatus !== 200) reject(config, refreshStatus);
        return reply(config, { success: true, data: { accessToken: access } });
      case '/auth/me':
        expect(config.headers.get('Authorization')).toBe('Bearer ' + access);
        return reply(config, { success: true, data: meUser });
      case '/test':
        if (config.headers.get('Authorization') !== 'Bearer ' + access) reject(config, 401);
        return reply(config, { success: true });
      default:
        return reply(config, { success: true, message: 'Confirmed' });
    }
  });
});
afterEach(async () => {
  await useAuthStore.getState().reset();
  window.localStorage.clear();
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
});

describe('Browser session cutover', () => {
  it('uses browser login and never stores JWTs in localStorage', async () => {
    await session.login(credentials);
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(tokenService.getMode()).toBe('browser');
    expect(tokenService.getRefreshToken()).toBeNull();
    expect(window.localStorage.getItem(BROWSER_AUTH_STORAGE_KEY)).not.toContain('login-access');
  });
  it('restores after memory loss using cookie refresh followed by bearer /me', async () => {
    await session.login(credentials);
    await useAuthStore.getState().reset();
    mocks.transport.mockClear();
    await session.restore();
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().user).toEqual(user);
    expect(mocks.transport.mock.calls.map(([config]) => config.url)).toEqual(['/auth/browser/refresh', '/auth/me']);
  });
  it('preserves protected route during StrictMode startup and avoids duplicate refresh', async () => {
    await session.login(credentials);
    await useAuthStore.getState().reset();
    mocks.transport.mockClear();
    render(<StrictMode><AuthProvider><MemoryRouter initialEntries={['/admin/dashboard']}>
      <Routes><Route element={<ProtectedRoute />}><Route path="/admin/dashboard" element={<div>Dashboard</div>} /></Route>
      <Route path="/login" element={<div>Login page</div>} /></Routes>
    </MemoryRouter></AuthProvider></StrictMode>);
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
    await screen.findByText('Dashboard');
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
    expect(mocks.transport.mock.calls.filter(([config]) => config.url === '/auth/browser/refresh')).toHaveLength(1);
  });
  it('does not refresh without prior login marker', async () => {
    await session.restore();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(mocks.transport).not.toHaveBeenCalled();
  });
  it('requires login after definitive refresh failure', async () => {
    await session.login(credentials);
    await useAuthStore.getState().reset();
    refreshStatus = 401;
    await session.restore();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(coordinator.read()?.state).toBe('blocked');
  });
  it('shows recoverable state on network/server failure and retries', async () => {
    await session.login(credentials);
    await useAuthStore.getState().reset();
    refreshStatus = 503;
    await session.restore();
    expect(useAuthStore.getState().status).toBe('restore-error');
    refreshStatus = 200;
    await session.restore();
    expect(useAuthStore.getState().status).toBe('authenticated');
  });
  it('uses browser refresh for concurrent 401s, retries with the new access token', async () => {
    await session.login(credentials);
    mocks.transport.mockClear();
    await Promise.all([apiClient.get('/test'), apiClient.get('/test')]);
    expect(mocks.transport.mock.calls.filter(([config]) => config.url === '/auth/browser/refresh')).toHaveLength(1);
    expect(tokenService.getAccessToken()).toBe(access);
  });
  it('rejects changed user on runtime refresh and blocks restoration', async () => {
    await session.login(credentials);
    meUser = { ...user, id: 'different-user' };
    await expect(session.refresh()).rejects.toMatchObject({ reason: 'INVALID_SESSION' });
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(coordinator.read()?.state).toBe('blocked');
  });
  it('cookie logout prevents another reload from restoring', async () => {
    await session.login(credentials);
    expect(await session.logout(tokenService.getSessionId())).toBe(true);
    mocks.transport.mockClear();
    await session.restore();
    expect(mocks.transport).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
  it('logout-all blocks restore and uses browser endpoint', async () => {
    await session.login(credentials);
    const id = tokenService.getSessionId();
    await session.revoke(id, () => authApiService.browserLogoutAll(id), () => false);
    expect(coordinator.read()?.state).toBe('blocked');
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(mocks.transport.mock.calls.at(-1)?.[0].url).toBe('/auth/browser/logout-all');
  });
  it('blocks stale tab requests after a peer login', async () => {
    await session.login(credentials);
    await coordinator.login(coordinator.read(), async () => 'peer');
    mocks.transport.mockClear();
    await expect(apiClient.get('/test')).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(mocks.transport).not.toHaveBeenCalled();
    await waitFor(() => expect(useAuthStore.getState().status).toBe('unauthenticated'));
  });
  it('never dispatches real auth during mock provider startup', async () => {
    mocks.env.ENABLE_MOCK_AUTH = true;
    render(<AuthProvider><div>Mock content</div></AuthProvider>);
    expect(screen.getByText('Mock content')).toBeInTheDocument();
    expect(mocks.transport).not.toHaveBeenCalled();
    mocks.env.ENABLE_MOCK_AUTH = false;
  });
});
