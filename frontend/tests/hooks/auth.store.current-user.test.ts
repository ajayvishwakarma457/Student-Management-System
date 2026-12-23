import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../src/stores/auth.store';
import { tokenService } from '../../src/services/token.service';
import { queryClient } from '../../src/lib/query-client';
import type { AuthUser } from '../../src/types/auth.types';

const { mockEnv } = vi.hoisted(() => ({
  mockEnv: {
    API_BASE_URL: 'http://localhost:5000/api/v1',
    API_TIMEOUT: 15000,
    ENABLE_MOCK_AUTH: false,
    ENABLE_DEBUG: false,
    IS_DEVELOPMENT: true,
  },
}));
vi.mock('../../src/config/env', () => ({ env: mockEnv }));

const adminUser: AuthUser = {
  id: 'admin-001', name: 'Test Admin',
  email: 'admin@example.com', role: 'ADMIN',
};
const updatedUser: AuthUser = {
  ...adminUser, name: 'Updated Admin', email: 'updated@example.com',
};
const tokens = { accessToken: 'test-access-token', refreshToken: 'test-refresh-token' };

async function login(user: AuthUser = adminUser) {
  await useAuthStore.getState().setSession({
    user, tokens, expiresAt: Date.now() + 900000,
  });
  return tokenService.getSessionId();
}

describe('Auth Store Current User Synchronization', () => {
  beforeEach(async () => {
    mockEnv.ENABLE_MOCK_AUTH = false;
    await useAuthStore.getState().reset();
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    mockEnv.ENABLE_MOCK_AUTH = false;
    await useAuthStore.getState().reset();
  });

  it('should update the authenticated user', async () => {
    const sessionId = await login();
    await useAuthStore.getState().updateUser(updatedUser, sessionId);
    expect(useAuthStore.getState().user).toEqual(updatedUser);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('should preserve both JWT tokens', async () => {
    const sessionId = await login();
    await useAuthStore.getState().updateUser(updatedUser, sessionId);
    expect(tokenService.getAccessToken()).toBe(tokens.accessToken);
    expect(tokenService.getRefreshToken()).toBe(tokens.refreshToken);
  });

  it('should preserve session identity and token revision', async () => {
    const sessionId = await login();
    const revision = tokenService.getSessionRevision();
    queryClient.setQueryData(['students'], [{ id: 'student-001' }]);
    await useAuthStore.getState().updateUser(updatedUser, sessionId);
    expect(tokenService.getSessionId()).toBe(sessionId);
    expect(tokenService.getSessionRevision()).toBe(revision);
    expect(queryClient.getQueryData(['students'])).toEqual([{ id: 'student-001' }]);
  });

  it('should ignore a different user ID', async () => {
    const sessionId = await login();
    await useAuthStore.getState().updateUser({ ...updatedUser, id: 'other-user' }, sessionId);
    expect(useAuthStore.getState().user).toEqual(adminUser);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('should ignore a stale session ID', async () => {
    const oldSessionId = await login();
    const newSessionId = await login();
    expect(newSessionId).not.toBe(oldSessionId);
    await useAuthStore.getState().updateUser(updatedUser, oldSessionId);
    expect(useAuthStore.getState().user).toEqual(adminUser);
    expect(tokenService.getSessionId()).toBe(newSessionId);
  });

  it('should ignore updates after logout', async () => {
    const sessionId = await login();
    await useAuthStore.getState().logout();
    await useAuthStore.getState().updateUser(updatedUser, sessionId);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('should expire the session when the user role changes', async () => {
    const sessionId = await login();
    queryClient.setQueryData(['admin-dashboard'], { totalStudents: 100 });
    await useAuthStore.getState().updateUser({ ...updatedUser, role: 'TEACHER' }, sessionId);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().sessionEndReason).toBe('expired');
    expect(tokenService.hasTokens()).toBe(false);
    expect(queryClient.getQueryData(['admin-dashboard'])).toBeUndefined();
  });

  it('should ignore synchronization when mock mode is enabled', async () => {
    const sessionId = await login();
    mockEnv.ENABLE_MOCK_AUTH = true;
    await useAuthStore.getState().updateUser(updatedUser, sessionId);
    expect(useAuthStore.getState().user).toEqual(adminUser);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });
});
