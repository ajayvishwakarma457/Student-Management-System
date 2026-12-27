import type { AxiosAdapter, AxiosResponse, CreateAxiosDefaults, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  transport: vi.fn<AxiosAdapter>(),
  config: {
    ENABLE_MOCK_AUTH: false,
    ENABLE_DEBUG: false,
    IS_DEVELOPMENT: true,
    API_BASE_URL: 'http://localhost:5000/api/v1',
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

import { tokenService } from '../../src/services/token.service';
import { tokenRefreshService } from '../../src/services/token-refresh.service';

function response(req: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse {
  return { config: req, data, status, statusText: String(status), headers: {} };
}

beforeEach(() => {
  tokenService.clearTokens();
  mocks.config.ENABLE_MOCK_AUTH = false;
  mocks.transport.mockReset();
});
afterEach(() => {
  tokenService.clearTokens();
  mocks.config.ENABLE_MOCK_AUTH = false;
});

const legacy = { accessToken: 'legacy-access', refreshToken: 'legacy-refresh' };

describe('Staged browser token storage', () => {
  it('establishes a session holding only an access token and changes session ID', () => {
    const id = tokenService.getSessionId();
    const revision = tokenService.getSessionRevision();
    expect(tokenService.setBrowserTokens({ accessToken: 'browser-access' }, revision)).toBe(true);
    expect(tokenService.getAccessToken()).toBe('browser-access');
    expect(tokenService.getRefreshToken()).toBeNull();
    expect(tokenService.getMode()).toBe('browser');
    expect(tokenService.hasTokens()).toBe(true);
    expect(tokenService.getSessionId()).toBe(id + 1);
    expect(tokenService.getSessionRevision()).toBe(revision + 1);
  });

  it('rotates access token without changing session ID', () => {
    tokenService.setBrowserTokens({ accessToken: 'first' }, tokenService.getSessionRevision());
    const id = tokenService.getSessionId();
    const revision = tokenService.getSessionRevision();
    expect(tokenService.replaceBrowserTokens({ accessToken: 'second' }, revision)).toBe(true);
    expect(tokenService.getAccessToken()).toBe('second');
    expect(tokenService.getSessionId()).toBe(id);
    expect(tokenService.getSessionRevision()).toBe(revision + 1);
    expect(tokenService.getRefreshToken()).toBeNull();
  });

  it('rejects stale setup and rotation after a session changes', () => {
    tokenService.setBrowserTokens({ accessToken: 'first' }, tokenService.getSessionRevision());
    const revision = tokenService.getSessionRevision();
    tokenService.clearTokens();
    tokenService.setTokens(legacy);
    expect(tokenService.setBrowserTokens({ accessToken: 'stale' }, revision)).toBe(false);
    expect(tokenService.replaceBrowserTokens({ accessToken: 'stale' }, revision)).toBe(false);
    expect(tokenService.getAccessToken()).toBe(legacy.accessToken);
  });

  it('prevents refresh methods from overwriting another authentication mode', () => {
    tokenService.setTokens(legacy);
    expect(tokenService.replaceBrowserTokens({ accessToken: 'bad' }, tokenService.getSessionRevision())).toBe(false);
    tokenService.setBrowserTokens({ accessToken: 'browser' }, tokenService.getSessionRevision());
    expect(tokenService.replaceTokens(legacy, tokenService.getSessionRevision())).toBe(false);
    expect(tokenService.getAccessToken()).toBe('browser');
    expect(tokenService.getRefreshToken()).toBeNull();
  });

  it('rejects blank browser tokens and does not mutate state', () => {
    const revision = tokenService.getSessionRevision();
    expect(() => tokenService.setBrowserTokens({ accessToken: ' ' }, revision)).toThrow('Invalid browser authentication tokens.');
    expect(tokenService.getSessionRevision()).toBe(revision);
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('keeps legacy token setup and rotation compatible', () => {
    tokenService.setTokens(legacy);
    expect(tokenService.getMode()).toBe('legacy');
    expect(tokenService.getRefreshToken()).toBe(legacy.refreshToken);
    const revision = tokenService.getSessionRevision();
    expect(tokenService.replaceTokens({ accessToken: 'new-access', refreshToken: 'new-refresh' }, revision)).toBe(true);
    expect(tokenService.getRefreshToken()).toBe('new-refresh');
    tokenService.clearTokens();
    expect(tokenService.getMode()).toBeNull();
    expect(tokenService.hasTokens()).toBe(false);
  });
});

describe('Staged browser refresh transport', () => {
  it('sends a credentialed empty-body browser refresh and never stores tokens', async () => {
    mocks.transport.mockImplementation(async (request) =>
      response(request, { success: true, data: { accessToken: 'fresh-access' } }));
    const revision = tokenService.getSessionRevision();
    await expect(tokenRefreshService.requestBrowserAccessToken()).resolves.toBe('fresh-access');
    const req = mocks.transport.mock.calls[0][0];
    expect(req.url).toBe('/auth/browser/refresh');
    expect(req.method).toBe('post');
    expect(req.withCredentials).toBe(true);
    expect(req.headers.has('Authorization')).toBe(false);
    expect(JSON.parse(req.data)).toEqual({});
    expect(tokenService.getAccessToken()).toBeNull();
    expect(tokenService.getSessionRevision()).toBe(revision);
  });

  it('classifies 401 without clearing a current session', async () => {
    tokenService.setTokens(legacy);
    mocks.transport.mockImplementation(async (request) => {
      throw new AxiosError('Unauthorized', undefined, request, undefined, response(request, {}, 401));
    });
    await expect(tokenRefreshService.requestBrowserAccessToken()).rejects.toMatchObject({ reason: 'INVALID_SESSION', statusCode: 401 });
    expect(tokenService.getAccessToken()).toBe(legacy.accessToken);
    expect(mocks.transport).toHaveBeenCalledTimes(1);
  });

  it('classifies a network failure as temporary and never retries', async () => {
    mocks.transport.mockImplementation(async () => { throw new AxiosError('Network error'); });
    await expect(tokenRefreshService.requestBrowserAccessToken()).rejects.toMatchObject({ reason: 'TEMPORARY_FAILURE' });
    expect(mocks.transport).toHaveBeenCalledTimes(1);
  });

  it('rejects a malformed success response', async () => {
    mocks.transport.mockImplementation(async (request) => response(request, { success: true, data: { accessToken: ' ' } }));
    await expect(tokenRefreshService.requestBrowserAccessToken()).rejects.toMatchObject({ reason: 'INVALID_RESPONSE' });
  });

  it('does not send live refresh requests in mock mode', async () => {
    mocks.config.ENABLE_MOCK_AUTH = true;
    await expect(tokenRefreshService.requestBrowserAccessToken()).rejects.toMatchObject({ reason: 'TEMPORARY_FAILURE' });
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('preserves legacy refresh behavior, including same-tab deduplication', async () => {
    tokenService.setTokens(legacy);
    const result = { accessToken: 'rotated-access', refreshToken: 'rotated-refresh' };
    mocks.transport.mockImplementation(async (request) => response(request, { success: true, data: result }));
    const first = tokenRefreshService.refresh();
    const second = tokenRefreshService.refresh();
    expect(first).toBe(second);
    await expect(first).resolves.toBe('rotated-access');
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    const req = mocks.transport.mock.calls[0][0];
    expect(req.url).toBe('/auth/refresh');
    expect(req.withCredentials).toBe(false);
    expect(JSON.parse(req.data)).toEqual({ refreshToken: legacy.refreshToken });
    expect(tokenService.getRefreshToken()).toBe(result.refreshToken);
  });
});
