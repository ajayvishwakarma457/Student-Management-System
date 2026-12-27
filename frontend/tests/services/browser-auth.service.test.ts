import type { AxiosAdapter, AxiosResponse, CreateAxiosDefaults, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

import { authApiService } from '../../src/services/auth.service';
import { tokenService } from '../../src/services/token.service';
import { tokenRefreshService } from '../../src/services/token-refresh.service';

const success = { success: true, message: 'Logged out from all sessions.' };

function response(request: InternalAxiosRequestConfig, data: unknown = success, status = 200): AxiosResponse {
  return { config: request, data, status, statusText: String(status), headers: {} };
}

function signIn(id: string): number {
  tokenService.setTokens({ accessToken: `access-${id}`, refreshToken: `refresh-${id}` });
  return tokenService.getSessionId();
}

beforeEach(() => {
  mocks.config.ENABLE_MOCK_AUTH = false;
  mocks.transport.mockReset();
  mocks.transport.mockImplementation(async (request) => response(request));
  signIn('one');
});

afterEach(() => {
  tokenService.clearTokens();
  mocks.config.ENABLE_MOCK_AUTH = false;
});


const user = { id: 'admin-1', name: 'Test Admin', email: 'admin@example.com', role: 'ADMIN' };
const credentials = { email: user.email, password: 'example-local-test-only' };

describe('Staged browser authentication API service', () => {
  it('accepts cookie-based login without a JSON refresh token and sends credentials', async () => {
    const data = { accessToken: 'browser-access', user };
    mocks.transport.mockImplementation(async (request) => response(request, { success: true, data }));
    await expect(authApiService.browserLogin(credentials)).resolves.toEqual(data);
    const req = mocks.transport.mock.calls[0][0];
    expect(req.url).toBe('/auth/browser/login');
    expect(req.withCredentials).toBe(true);
    expect(req.headers.has('Authorization')).toBe(false);
  });

  it('keeps legacy login unchanged', async () => {
    const data = { accessToken: 'legacy-access', refreshToken: 'legacy-refresh', user };
    mocks.transport.mockImplementation(async (request) => response(request, { success: true, data }));
    await expect(authApiService.login(credentials)).resolves.toEqual(data);
    const req = mocks.transport.mock.calls[0][0];
    expect(req.url).toBe('/auth/login');
    expect(req.withCredentials).toBe(false);
  });

  it('rejects invalid browser login responses', async () => {
    mocks.transport.mockImplementation(async (request) => response(request, { success: true, data: { user } }));
    await expect(authApiService.browserLogin(credentials)).rejects.toThrow('Invalid browser login response.');
  });

  it('sends cookie-only browser logout with no bearer token', async () => {
    await authApiService.browserLogout(tokenService.getSessionId());
    const req = mocks.transport.mock.calls[0][0];
    expect(req.url).toBe('/auth/browser/logout');
    expect(req.withCredentials).toBe(true);
    expect(req.headers.has('Authorization')).toBe(false);
    expect(JSON.parse(req.data)).toEqual({});
  });

  it('sends bearer token and cookies for browser logout-all and password change', async () => {
    const id = tokenService.getSessionId();
    await authApiService.browserLogoutAll(id);
    await authApiService.browserChangePassword({ currentPassword: 'old', newPassword: 'new' }, id);
    expect(mocks.transport.mock.calls.map(([req]) => req.url)).toEqual(['/auth/browser/logout-all', '/auth/browser/change-password']);
    for (const [req] of mocks.transport.mock.calls) {
      expect(req.withCredentials).toBe(true);
      expect(req.headers.get('Authorization')).toBe('Bearer access-one');
    }
  });

  it('rejects a stale expected session before dispatching browser logout', async () => {
    const previous = tokenService.getSessionId();
    signIn('two');
    await expect(authApiService.browserLogout(previous)).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('blocks browser login in mock mode', async () => {
    mocks.config.ENABLE_MOCK_AUTH = true;
    await expect(authApiService.browserLogin(credentials)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('does not refresh or replay browser auth operation 401 responses', async () => {
    const refresh = vi.spyOn(tokenRefreshService, 'refresh');
    mocks.transport.mockImplementation(async (request) => {
      throw new AxiosError('Unauthorized', undefined, request, undefined, response(request, {}, 401));
    });
    const id = tokenService.getSessionId();
    await expect(authApiService.browserLogin(credentials)).rejects.toMatchObject({ statusCode: 401 });
    await expect(authApiService.browserLogout(id)).rejects.toMatchObject({ statusCode: 401 });
    await expect(authApiService.browserLogoutAll(id)).rejects.toMatchObject({ statusCode: 401 });
    await expect(authApiService.browserChangePassword({ currentPassword: 'old', newPassword: 'new' }, id)).rejects.toMatchObject({ statusCode: 401 });
    expect(refresh).not.toHaveBeenCalled();
    expect(mocks.transport).toHaveBeenCalledTimes(4);
  });
});
