import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({
  ENABLE_MOCK_AUTH: false,
  ENABLE_DEBUG: false,
  IS_DEVELOPMENT: true,
  API_BASE_URL: 'http://localhost:5000/api/v1',
  API_TIMEOUT: 1000,
}));
vi.mock('../../src/config/env', () => ({ env: config }));

import {
  browserAuthCoordinator as coordinator,
  BROWSER_AUTH_LOCK_NAME,
  BROWSER_AUTH_STORAGE_KEY,
} from '../../src/services/browser-auth-coordinator.service';
import { TokenRefreshError } from '../../src/services/token-refresh.service';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

// Fake exclusive lock queue; tests use the same coordinator API as distinct
// callers would. Actual cross-tab lock/cookie behavior needs Playwright.
let tail: Promise<unknown>;
const request = vi.fn((name: string, options: { mode: string }, callback: () => Promise<unknown>) => {
  expect(name).toBe(BROWSER_AUTH_LOCK_NAME);
  expect(options.mode).toBe('exclusive');
  const next = tail.then(callback);
  tail = next.catch(() => undefined);
  return next;
});
const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');

beforeEach(() => {
  window.localStorage.clear();
  config.ENABLE_MOCK_AUTH = false;
  tail = Promise.resolve();
  request.mockClear();
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
});
afterEach(() => {
  window.localStorage.clear();
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
});

async function login() {
  return (await coordinator.login(coordinator.read(), async () => 'test-result')).marker;
}

describe('Browser authentication coordination', () => {
  it('publishes only a non-secret active generation after successful login', async () => {
    const result = await coordinator.login(null, async () => {
      expect(coordinator.read()?.state).toBe('blocked');
      return { accessToken: 'test-access', user: 'test-user' };
    });
    const serialized = JSON.parse(window.localStorage.getItem(BROWSER_AUTH_STORAGE_KEY)!);
    expect(serialized).toEqual(result.marker);
    expect(Object.keys(serialized).sort()).toEqual(['generation', 'state']);
    expect(result.marker.state).toBe('active');
    expect(coordinator.isCurrent(result.marker)).toBe(true);
  });

  it('keeps restoration blocked when login fails', async () => {
    await expect(coordinator.login(null, async () => { throw new Error('login failed'); })).rejects.toThrow('login failed');
    expect(coordinator.read()?.state).toBe('blocked');
    const perform = vi.fn(async () => 'never');
    await expect(coordinator.refresh(coordinator.read(), perform)).rejects.toMatchObject({ reason: 'BLOCKED' });
    expect(perform).not.toHaveBeenCalled();
  });

  it('serializes refresh operations sharing the same generation', async () => {
    const marker = await login();
    const gate = deferred();
    const started = deferred();
    const second = vi.fn(async () => 'second');
    const a = coordinator.refresh(marker, async () => { started.resolve(); await gate.promise; return 'first'; });
    await started.promise;
    const b = coordinator.refresh(marker, second);
    expect(second).not.toHaveBeenCalled();
    gate.resolve();
    await expect(a).resolves.toBe('first');
    await expect(b).resolves.toBe('second');
    expect(coordinator.isCurrent(marker)).toBe(true);
  });

  it('rejects a queued refresh after a newer login changes generation', async () => {
    const marker = await login();
    const gate = deferred();
    const started = deferred();
    const newLogin = coordinator.login(marker, async () => { started.resolve(); await gate.promise; return 'new'; });
    await started.promise;
    const perform = vi.fn(async () => 'never');
    const refresh = coordinator.refresh(marker, perform);
    const rejected = expect(refresh).rejects.toMatchObject({ reason: 'SESSION_CHANGED' });
    gate.resolve();
    const result = await newLogin;
    await rejected;
    expect(perform).not.toHaveBeenCalled();
    expect(coordinator.isCurrent(result.marker)).toBe(true);
  });

  it('rejects stale queued logout without touching a new cookie', async () => {
    const marker = await login();
    await coordinator.login(marker, async () => 'new');
    const perform = vi.fn(async () => 'never');
    await expect(coordinator.logout(marker, perform)).rejects.toMatchObject({ reason: 'SESSION_CHANGED' });
    expect(perform).not.toHaveBeenCalled();
  });

  it('blocks restoration before logout and retains barrier after network failure', async () => {
    const marker = await login();
    await expect(coordinator.logout(marker, async () => {
      expect(coordinator.read()?.state).toBe('blocked');
      throw new Error('network failure');
    })).rejects.toThrow('network failure');
    expect(coordinator.read()?.state).toBe('blocked');
    expect(coordinator.isCurrent(marker)).toBe(false);
  });

  it('blocks generation when refresh is definitively rejected', async () => {
    const marker = await login();
    await expect(coordinator.refresh(marker, async () => {
      throw new TokenRefreshError('INVALID_SESSION', 'Expired', 401);
    })).rejects.toMatchObject({ reason: 'INVALID_SESSION' });
    expect(coordinator.read()?.state).toBe('blocked');
  });

  it('retains the marker after a temporary refresh failure without retrying', async () => {
    const marker = await login();
    const perform = vi.fn(async () => { throw new TokenRefreshError('TEMPORARY_FAILURE', 'Network'); });
    await expect(coordinator.refresh(marker, perform)).rejects.toMatchObject({ reason: 'TEMPORARY_FAILURE' });
    expect(perform).toHaveBeenCalledTimes(1);
    expect(coordinator.isCurrent(marker)).toBe(true);
  });

  it('blocks the generation after confirmed revocation', async () => {
    const marker = await login();
    await expect(coordinator.revoke(marker, async () => 'confirmed', () => false)).resolves.toBe('confirmed');
    expect(coordinator.read()?.state).toBe('blocked');
  });

  it('keeps state after a proven non-mutating failure, blocks ambiguous failure', async () => {
    const marker = await login();
    await expect(coordinator.revoke(marker, async () => { throw new Error('invalid password'); }, () => true)).rejects.toThrow('invalid password');
    expect(coordinator.isCurrent(marker)).toBe(true);
    await expect(coordinator.revoke(marker, async () => { throw new Error('unknown outcome'); }, () => false)).rejects.toThrow('unknown outcome');
    expect(coordinator.read()?.state).toBe('blocked');
  });

  it('does not restore without an active marker or bypass unsupported locks', async () => {
    const perform = vi.fn(async () => 'never');
    await expect(coordinator.refresh(null, perform)).rejects.toMatchObject({ reason: 'BLOCKED' });
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    await expect(coordinator.login(null, perform)).rejects.toMatchObject({ reason: 'UNAVAILABLE' });
    expect(perform).not.toHaveBeenCalled();
  });

  it('does not run cookie operations in mock mode', async () => {
    config.ENABLE_MOCK_AUTH = true;
    const perform = vi.fn(async () => 'never');
    await expect(coordinator.login(null, perform)).rejects.toMatchObject({ reason: 'UNAVAILABLE' });
    expect(perform).not.toHaveBeenCalled();
  });

  it('fails closed on corrupted coordination storage', async () => {
    window.localStorage.setItem(BROWSER_AUTH_STORAGE_KEY, '{}');
    expect(() => coordinator.read()).toThrow('Browser session coordination is unavailable.');
    const perform = vi.fn(async () => 'never');
    await expect(coordinator.login(null, perform)).rejects.toMatchObject({ reason: 'UNAVAILABLE' });
    expect(perform).not.toHaveBeenCalled();
  });

  it('reads current marker on storage notification and unsubscribes', async () => {
    const marker = await login();
    const observer = vi.fn();
    const unsubscribe = coordinator.subscribe(observer);
    window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }));
    expect(observer).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent('storage', { key: BROWSER_AUTH_STORAGE_KEY, newValue: 'stale' }));
    expect(observer).toHaveBeenCalledWith(marker);
    window.localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(observer).toHaveBeenLastCalledWith(null);
    unsubscribe();
    window.dispatchEvent(new StorageEvent('storage', { key: BROWSER_AUTH_STORAGE_KEY }));
    expect(observer).toHaveBeenCalledTimes(2);
  });
});
