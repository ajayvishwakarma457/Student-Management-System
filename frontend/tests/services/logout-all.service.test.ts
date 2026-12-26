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

describe('Logout all sessions API service', () => {
  it('POSTs without a request body and uses the correct access token', async () => {
    await expect(authApiService.logoutAll()).resolves.toEqual(success);
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    const request = mocks.transport.mock.calls[0][0];
    expect(request.url).toBe('/auth/logout-all');
    expect(request.method).toBe('post');
    expect(request.headers.get('Authorization')).toBe('Bearer access-one');
    // Axios can serialize undefined to an empty JSON body; no fields may be sent.
    expect([undefined, '', '{}']).toContain(request.data);
    // Cleanup belongs to the next mutation layer, not the transport.
    expect(tokenService.getAccessToken()).toBe('access-one');
  });

  it('rejects a stale expected session before dispatch', async () => {
    const previous = tokenService.getSessionId();
    signIn('two');
    await expect(authApiService.logoutAll(previous)).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(mocks.transport).not.toHaveBeenCalled();
    expect(tokenService.getAccessToken()).toBe('access-two');
  });

  it('blocks unauthenticated calls before dispatch', async () => {
    tokenService.clearTokens();
    await expect(authApiService.logoutAll()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('blocks live calls in mock mode', async () => {
    mocks.config.ENABLE_MOCK_AUTH = true;
    await expect(authApiService.logoutAll()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('never refreshes or replays a 401 response', async () => {
    const refresh = vi.spyOn(tokenRefreshService, 'refresh');
    mocks.transport.mockImplementation(async (request) => {
      throw new AxiosError('Unauthorized', undefined, request, undefined, response(request, {}, 401));
    });
    await expect(authApiService.logoutAll()).rejects.toMatchObject({ statusCode: 401 });
    expect(refresh).not.toHaveBeenCalled();
    expect(mocks.transport).toHaveBeenCalledTimes(1);
  });

  it('rejects a false success response', async () => {
    mocks.transport.mockImplementation(async (request) => response(request, { success: false }));
    await expect(authApiService.logoutAll()).rejects.toThrow('Unable to logout all sessions.');
  });

  it.each([200, 401])('rejects an old session result (%i), preserving the newer credentials', async (status) => {
    mocks.transport.mockImplementation(async (request) => {
      signIn('two');
      if (status === 401) {
        throw new AxiosError('Unauthorized', undefined, request, undefined, response(request, {}, status));
      }
      return response(request);
    });
    await expect(authApiService.logoutAll()).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(tokenService.getAccessToken()).toBe('access-two');
  });

  it('reports a timeout without replaying a revocation request', async () => {
    mocks.transport.mockImplementation(async (request) => {
      throw new AxiosError('Timeout', 'ECONNABORTED', request);
    });
    await expect(authApiService.logoutAll()).rejects.toMatchObject({ code: 'TIMEOUT' });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
  });
});
