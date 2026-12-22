import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { useAuthStore } from '../../src/stores/auth.store';
import { tokenService } from '../../src/services/token.service';
import { queryClient } from '../../src/lib/query-client';

import type {
  AuthSession,
  AuthUser,
} from '../../src/types/auth.types';

const { mockEnv } = vi.hoisted(() => ({
  mockEnv: {
    API_BASE_URL: 'http://localhost:5000/api/v1',
    API_TIMEOUT: 15000,
    ENABLE_MOCK_AUTH: false,
    ENABLE_DEBUG: false,
    IS_DEVELOPMENT: true,
  },
}));

vi.mock('../../src/config/env', () => ({
  env: mockEnv,
}));

const adminUser: AuthUser = {
  id: 'admin-001',
  name: 'Test Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
};

const teacherUser: AuthUser = {
  id: 'teacher-001',
  name: 'Test Teacher',
  email: 'teacher@example.com',
  role: 'TEACHER',
};

const studentUser: AuthUser = {
  id: 'student-001',
  name: 'Test Student',
  email: 'student@example.com',
  role: 'STUDENT',
};

const initialTokens = {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
};

const rotatedTokens = {
  accessToken: 'rotated-access-token',
  refreshToken: 'rotated-refresh-token',
};

function createSession(
  user: AuthUser = adminUser,
  tokens = initialTokens
): AuthSession {
  return {
    user,
    tokens,
    expiresAt: Date.now() + 15 * 60 * 1000,
  };
}

function createDeferred() {
  let resolve!: () => void;

  const promise = new Promise<void>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

describe('Real JWT Authentication Store', () => {
  beforeEach(async () => {
    mockEnv.ENABLE_MOCK_AUTH = false;

    await useAuthStore.getState().reset();

    tokenService.clearTokens();
    queryClient.clear();
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    await useAuthStore.getState().reset();

    tokenService.clearTokens();
    queryClient.clear();
  });

  // ==========================================
  // Initial authentication state
  // ==========================================

  describe('Initial authentication state', () => {
    it('should initially be unauthenticated', () => {
      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');
    });

    it('should initially have no authenticated user', () => {
      expect(
        useAuthStore.getState().user
      ).toBeNull();
    });

    it('should initially have no JWT tokens', () => {
      expect(tokenService.hasTokens()).toBe(false);
    });
  });

  // ==========================================
  // Role-based JWT authentication
  // ==========================================

  describe('Role-based JWT authentication', () => {
    it.each([
      adminUser,
      teacherUser,
      studentUser,
    ])(
      'should authenticate a $role user',
      async (user) => {
        await useAuthStore
          .getState()
          .setSession(createSession(user));

        expect(
          useAuthStore.getState().status
        ).toBe('authenticated');

        expect(
          useAuthStore.getState().user
        ).toEqual(user);

        expect(tokenService.hasTokens()).toBe(true);
      }
    );

    it('should preserve the authenticated user role', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession(teacherUser));

      expect(
        useAuthStore.getState().user?.role
      ).toBe('TEACHER');
    });
  });

  // ==========================================
  // JWT token management
  // ==========================================

  describe('JWT token management', () => {
    it('should store the access token', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      expect(tokenService.getAccessToken()).toBe(
        initialTokens.accessToken
      );
    });

    it('should store the refresh token', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      expect(tokenService.getRefreshToken()).toBe(
        initialTokens.refreshToken
      );
    });

    it('should not expose JWT tokens in Zustand state', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      const serializedState = JSON.stringify(
        useAuthStore.getState()
      );

      expect(serializedState).not.toContain(
        initialTokens.accessToken
      );

      expect(serializedState).not.toContain(
        initialTokens.refreshToken
      );
    });

    it('should reject authentication without JWT tokens', async () => {
      const session: AuthSession = {
        user: adminUser,
        expiresAt: Date.now() + 900000,
      };

      await expect(
        useAuthStore.getState().setSession(session)
      ).rejects.toThrow(
        'Authentication tokens are required.'
      );

      expect(tokenService.hasTokens()).toBe(false);
    });

    it('should reject an empty access token', async () => {
      await expect(
        useAuthStore.getState().setSession(
          createSession(adminUser, {
            accessToken: '',
            refreshToken: 'valid-refresh-token',
          })
        )
      ).rejects.toThrow();

      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');

      expect(tokenService.hasTokens()).toBe(false);
    });

    it('should reject an empty refresh token', async () => {
      await expect(
        useAuthStore.getState().setSession(
          createSession(adminUser, {
            accessToken: 'valid-access-token',
            refreshToken: '',
          })
        )
      ).rejects.toThrow();

      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');

      expect(tokenService.hasTokens()).toBe(false);
    });
  });

  // ==========================================
  // Session validation
  // ==========================================

  describe('Session validation', () => {
    it('should preserve a valid JWT session', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      await useAuthStore.getState().checkSession();

      expect(
        useAuthStore.getState().status
      ).toBe('authenticated');
    });

    it('should not use the mock expiration timer in real mode', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      expect(
        useAuthStore.getState().expiresAt
      ).toBeNull();
    });

    it('should reject an already expired incoming session', async () => {
      const expiredSession: AuthSession = {
        ...createSession(),
        expiresAt: Date.now() - 1000,
      };

      await expect(
        useAuthStore
          .getState()
          .setSession(expiredSession)
      ).rejects.toThrow();

      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');

      expect(tokenService.hasTokens()).toBe(false);
    });

    it('should expire the session when JWT tokens disappear', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      tokenService.clearTokens();

      await useAuthStore.getState().checkSession();

      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');

      expect(
        useAuthStore.getState().sessionEndReason
      ).toBe('expired');
    });

    it('should preserve authentication after token rotation', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      const revision =
        tokenService.getSessionRevision();

      expect(
        tokenService.replaceTokens(
          rotatedTokens,
          revision
        )
      ).toBe(true);

      await useAuthStore.getState().checkSession();

      expect(
        useAuthStore.getState().status
      ).toBe('authenticated');

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );
    });
  });

  // ==========================================
  // Logout and session cleanup
  // ==========================================

  describe('Logout and session cleanup', () => {
    it('should logout an authenticated user', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      await useAuthStore.getState().logout();

      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');
    });

    it('should clear the authenticated user', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      await useAuthStore.getState().logout();

      expect(
        useAuthStore.getState().user
      ).toBeNull();
    });

    it('should clear both JWT tokens on logout', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      await useAuthStore.getState().logout();

      expect(tokenService.getAccessToken()).toBeNull();

      expect(tokenService.getRefreshToken()).toBeNull();
    });

    it('should record the expired session reason', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      await useAuthStore
        .getState()
        .logout('expired');

      expect(
        useAuthStore.getState().sessionEndReason
      ).toBe('expired');
    });

    it('should reset the session end reason', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      await useAuthStore
        .getState()
        .logout('expired');

      await useAuthStore.getState().reset();

      expect(
        useAuthStore.getState().sessionEndReason
      ).toBeNull();
    });

    it('should safely handle repeated logout operations', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      await useAuthStore.getState().logout();
      await useAuthStore.getState().logout();

      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');

      expect(tokenService.hasTokens()).toBe(false);
    });
  });

  // ==========================================
  // TanStack Query cache protection
  // ==========================================

  describe('TanStack Query cache protection', () => {
    it('should clear previous cached data during login', async () => {
      queryClient.setQueryData(
        ['students'],
        [{ id: 'student-001' }]
      );

      await useAuthStore
        .getState()
        .setSession(createSession());

      expect(
        queryClient.getQueryData(['students'])
      ).toBeUndefined();
    });

    it('should clear cached data during logout', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      queryClient.setQueryData(
        ['students'],
        [{ id: 'student-001' }]
      );

      await useAuthStore.getState().logout();

      expect(
        queryClient.getQueryData(['students'])
      ).toBeUndefined();
    });

    it('should cancel active queries during logout', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession());

      const cancelSpy = vi.spyOn(
        queryClient,
        'cancelQueries'
      );

      await useAuthStore.getState().logout();

      expect(cancelSpy).toHaveBeenCalled();
    });

    it('should clear previous user data when switching accounts', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession(adminUser));

      queryClient.setQueryData(
        ['admin-dashboard'],
        { totalStudents: 100 }
      );

      await useAuthStore
        .getState()
        .setSession(
          createSession(teacherUser, rotatedTokens)
        );

      expect(
        queryClient.getQueryData(['admin-dashboard'])
      ).toBeUndefined();

      expect(
        useAuthStore.getState().user
      ).toEqual(teacherUser);
    });
  });

  // ==========================================
  // Session race condition protection
  // ==========================================

  describe('Session race condition protection', () => {
    it('should not restore an old login after logout', async () => {
      const deferred = createDeferred();

      vi.spyOn(queryClient, 'cancelQueries')
        .mockImplementationOnce(
          () => deferred.promise
        );

      const loginRequest = useAuthStore
        .getState()
        .setSession(createSession(adminUser));

      const loginResult = Promise.allSettled([
        loginRequest,
      ]);

      try {
        await useAuthStore.getState().logout();
      } finally {
        deferred.resolve();
        await loginResult;
      }

      expect(
        useAuthStore.getState().status
      ).toBe('unauthenticated');

      expect(tokenService.hasTokens()).toBe(false);
    });

    it('should preserve the latest login during concurrent sessions', async () => {
      const deferred = createDeferred();

      vi.spyOn(queryClient, 'cancelQueries')
        .mockImplementationOnce(
          () => deferred.promise
        );

      const oldLogin = useAuthStore
        .getState()
        .setSession(createSession(adminUser));

      const oldLoginResult = Promise.allSettled([
        oldLogin,
      ]);

      try {
        await useAuthStore
          .getState()
          .setSession(
            createSession(
              teacherUser,
              rotatedTokens
            )
          );
      } finally {
        deferred.resolve();
        await oldLoginResult;
      }

      expect(
        useAuthStore.getState().user
      ).toEqual(teacherUser);

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );

      expect(tokenService.getRefreshToken()).toBe(
        rotatedTokens.refreshToken
      );
    });

    it('should not allow stale token rotation after account switching', async () => {
      await useAuthStore
        .getState()
        .setSession(createSession(adminUser));

      const oldRevision =
        tokenService.getSessionRevision();

      await useAuthStore
        .getState()
        .setSession(
          createSession(
            studentUser,
            rotatedTokens
          )
        );

      const result = tokenService.replaceTokens(
        initialTokens,
        oldRevision
      );

      expect(result).toBe(false);

      expect(
        useAuthStore.getState().user
      ).toEqual(studentUser);

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );
    });
  });
});