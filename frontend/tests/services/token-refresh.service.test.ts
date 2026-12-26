import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { tokenService } from '../../src/services/token.service';
import { tokenRefreshService } from '../../src/services/token-refresh.service';

const { mockPost, mockEnv } = vi.hoisted(() => ({
  mockPost: vi.fn(),

  mockEnv: {
    API_BASE_URL: 'http://localhost:5000/api/v1',
    API_TIMEOUT: 15000,
    ENABLE_MOCK_AUTH: false,
  },
}));

vi.mock('axios', () => ({
  default: {
    isAxiosError: (error: unknown) =>
      typeof error === 'object' && error !== null &&
      'isAxiosError' in error && error.isAxiosError === true,
    create: vi.fn(() => ({
      post: mockPost,
    })),
  },
}));

vi.mock('../../src/config/env', () => ({
  env: mockEnv,
}));

const initialTokens = {
  accessToken: 'initial-access-token',
  refreshToken: 'initial-refresh-token',
};

const rotatedTokens = {
  accessToken: 'rotated-access-token',
  refreshToken: 'rotated-refresh-token',
};

const newSessionTokens = {
  accessToken: 'new-session-access-token',
  refreshToken: 'new-session-refresh-token',
};

function createRefreshResponse() {
  return {
    data: {
      success: true,
      message: 'Token refreshed successfully',
      data: rotatedTokens,
    },
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

describe('Refresh Token Service', () => {
  beforeEach(() => {
    mockPost.mockReset();

    mockEnv.ENABLE_MOCK_AUTH = false;

    tokenService.clearTokens();
    tokenService.setTokens(initialTokens);
  });

  // ==========================================
  // Successful refresh
  // ==========================================

  describe('Successful token refresh', () => {
    it('should call the refresh API', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await tokenRefreshService.refresh();

      expect(mockPost).toHaveBeenCalledWith(
        '/auth/refresh',
        {
          refreshToken: initialTokens.refreshToken,
        }
      );
    });

    it('should return the new access token', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      const accessToken =
        await tokenRefreshService.refresh();

      expect(accessToken).toBe(
        rotatedTokens.accessToken
      );
    });

    it('should store the rotated access token', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await tokenRefreshService.refresh();

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );
    });

    it('should store the rotated refresh token', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await tokenRefreshService.refresh();

      expect(tokenService.getRefreshToken()).toBe(
        rotatedTokens.refreshToken
      );
    });

    it('should preserve the current session ID', async () => {
      const sessionId = tokenService.getSessionId();

      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await tokenRefreshService.refresh();

      expect(tokenService.getSessionId()).toBe(
        sessionId
      );
    });

    it('should increment the token revision', async () => {
      const revision =
        tokenService.getSessionRevision();

      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await tokenRefreshService.refresh();

      expect(
        tokenService.getSessionRevision()
      ).toBe(revision + 1);
    });
  });

  // ==========================================
  // Concurrent refresh protection
  // ==========================================

  describe('Concurrent refresh protection', () => {
    it('should share the same refresh Promise', async () => {
      const deferred =
        createDeferred<ReturnType<typeof createRefreshResponse>>();

      mockPost.mockReturnValue(deferred.promise);

      const first = tokenRefreshService.refresh();
      const second = tokenRefreshService.refresh();

      expect(first).toBe(second);

      deferred.resolve(createRefreshResponse());

      await Promise.all([first, second]);
    });

    it('should make one API call for 5 concurrent requests', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      const requests = Array.from(
        { length: 5 },
        () => tokenRefreshService.refresh()
      );

      const results = await Promise.all(requests);

      expect(mockPost).toHaveBeenCalledTimes(1);

      expect(results).toEqual(
        Array(5).fill(rotatedTokens.accessToken)
      );
    });

    it('should make one API call for 10 concurrent requests', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await Promise.all(
        Array.from(
          { length: 10 },
          () => tokenRefreshService.refresh()
        )
      );

      expect(mockPost).toHaveBeenCalledTimes(1);
    });

    it('should make one API call for 100 concurrent requests', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      const results = await Promise.all(
        Array.from(
          { length: 100 },
          () => tokenRefreshService.refresh()
        )
      );

      expect(mockPost).toHaveBeenCalledTimes(1);

      expect(results).toHaveLength(100);

      expect(results).toEqual(
        Array(100).fill(rotatedTokens.accessToken)
      );
    });

    it('should allow another refresh after completion', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await tokenRefreshService.refresh();
      await tokenRefreshService.refresh();

      expect(mockPost).toHaveBeenCalledTimes(2);

      expect(mockPost).toHaveBeenNthCalledWith(
        2,
        '/auth/refresh',
        {
          refreshToken: rotatedTokens.refreshToken,
        }
      );
    });
  });

  // ==========================================
  // Refresh status
  // ==========================================

  describe('Refresh operation status', () => {
    it('should initially report no active refresh', () => {
      expect(
        tokenRefreshService.isRefreshing()
      ).toBe(false);
    });

    it('should report an active refresh operation', async () => {
      const deferred =
        createDeferred<ReturnType<typeof createRefreshResponse>>();

      mockPost.mockReturnValue(deferred.promise);

      const request = tokenRefreshService.refresh();

      expect(
        tokenRefreshService.isRefreshing()
      ).toBe(true);

      deferred.resolve(createRefreshResponse());

      await request;
    });

    it('should reset refresh status after success', async () => {
      mockPost.mockResolvedValue(
        createRefreshResponse()
      );

      await tokenRefreshService.refresh();

      expect(
        tokenRefreshService.isRefreshing()
      ).toBe(false);
    });

    it('should reset refresh status after failure', async () => {
      mockPost.mockRejectedValue(
        new Error('Refresh failed')
      );

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toThrow();

      expect(
        tokenRefreshService.isRefreshing()
      ).toBe(false);
    });
  });

  // ==========================================
  // Failure handling
  // ==========================================

  describe('Refresh failure handling', () => {
    it('should reject a failed refresh request', async () => {
      mockPost.mockRejectedValue(
        new Error('Unauthorized')
      );

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toThrow(
        'Unable to refresh authentication session.'
      );
    });

    it('should clear tokens after HTTP 401 refresh rejection', async () => {
      mockPost.mockRejectedValue(
        { isAxiosError: true, response: { status: 401 } }
      );

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toThrow();

      expect(tokenService.hasTokens()).toBe(false);

      expect(
        tokenService.getAccessToken()
      ).toBeNull();

      expect(
        tokenService.getRefreshToken()
      ).toBeNull();
    });

    it('should reject an unsuccessful API response', async () => {
      mockPost.mockResolvedValue({
        data: {
          success: false,
          message: 'Refresh failed',
        },
      });

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toMatchObject({ reason: 'INVALID_RESPONSE' });

      expect(tokenService.getAccessToken()).toBe(initialTokens.accessToken);
      expect(tokenService.getRefreshToken()).toBe(initialTokens.refreshToken);
    });

    it('should reject a missing access token', async () => {
      mockPost.mockResolvedValue({
        data: {
          success: true,
          data: {
            refreshToken: 'valid-refresh-token',
          },
        },
      });

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toMatchObject({ reason: 'INVALID_RESPONSE' });

      expect(tokenService.getAccessToken()).toBe(initialTokens.accessToken);
      expect(tokenService.getRefreshToken()).toBe(initialTokens.refreshToken);
    });

    it('should reject a missing refresh token', async () => {
      mockPost.mockResolvedValue({
        data: {
          success: true,
          data: {
            accessToken: 'valid-access-token',
          },
        },
      });

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toMatchObject({ reason: 'INVALID_RESPONSE' });

      expect(tokenService.getAccessToken()).toBe(initialTokens.accessToken);
      expect(tokenService.getRefreshToken()).toBe(initialTokens.refreshToken);
    });

    it('should reject whitespace-only tokens', async () => {
      mockPost.mockResolvedValue({
        data: {
          success: true,
          data: {
            accessToken: '   ',
            refreshToken: '   ',
          },
        },
      });

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toMatchObject({ reason: 'INVALID_RESPONSE' });

      expect(tokenService.getAccessToken()).toBe(initialTokens.accessToken);
      expect(tokenService.getRefreshToken()).toBe(initialTokens.refreshToken);
    });

    it.each([429, 500, 503, undefined])(
      'should preserve tokens after temporary refresh failure (%s)',
      async (status) => {
        mockPost.mockRejectedValue({
          isAxiosError: true,
          response: status === undefined ? undefined : { status },
        });

        await expect(tokenRefreshService.refresh()).rejects.toMatchObject({
          reason: 'TEMPORARY_FAILURE',
        });

        expect(tokenService.getAccessToken()).toBe(initialTokens.accessToken);
        expect(tokenService.getRefreshToken()).toBe(initialTokens.refreshToken);
      }
    );

    it('should reject refresh without an active session', async () => {
      tokenService.clearTokens();

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toThrow(
        'Refresh token is unavailable.'
      );

      expect(mockPost).not.toHaveBeenCalled();
    });

    it('should reject all concurrent requests when refresh fails', async () => {
      mockPost.mockRejectedValue(
        { isAxiosError: true, response: { status: 401 } }
      );

      const results = await Promise.allSettled(
        Array.from(
          { length: 10 },
          () => tokenRefreshService.refresh()
        )
      );

      expect(mockPost).toHaveBeenCalledTimes(1);

      expect(
        results.every(
          (result) => result.status === 'rejected'
        )
      ).toBe(true);

      expect(tokenService.hasTokens()).toBe(false);
    });
  });

  // ==========================================
  // Race condition protection
  // ==========================================

  describe('Race condition protection', () => {
    it('should prevent stale refresh after logout', async () => {
      const deferred =
        createDeferred<ReturnType<typeof createRefreshResponse>>();

      mockPost.mockReturnValue(deferred.promise);

      const request = tokenRefreshService.refresh();

      tokenService.clearTokens();

      deferred.resolve(createRefreshResponse());

      await expect(request).rejects.toThrow();

      expect(tokenService.hasTokens()).toBe(false);
    });

    it('should preserve a new login during an old refresh', async () => {
      const deferred =
        createDeferred<ReturnType<typeof createRefreshResponse>>();

      mockPost.mockReturnValue(deferred.promise);

      const request = tokenRefreshService.refresh();

      tokenService.setTokens(newSessionTokens);

      deferred.resolve(createRefreshResponse());

      await expect(request).rejects.toThrow();

      expect(tokenService.getAccessToken()).toBe(
        newSessionTokens.accessToken
      );

      expect(tokenService.getRefreshToken()).toBe(
        newSessionTokens.refreshToken
      );
    });

    it('should not clear a new session when an old refresh fails', async () => {
      const deferred =
        createDeferred<ReturnType<typeof createRefreshResponse>>();

      mockPost.mockReturnValue(deferred.promise);

      const request = tokenRefreshService.refresh();

      tokenService.setTokens(newSessionTokens);

      deferred.reject(
        new Error('Old refresh failed')
      );

      await expect(request).rejects.toThrow();

      expect(tokenService.getAccessToken()).toBe(
        newSessionTokens.accessToken
      );

      expect(tokenService.hasTokens()).toBe(true);
    });

    it('should not reuse an old refresh for a new session', async () => {
      const oldDeferred =
        createDeferred<ReturnType<typeof createRefreshResponse>>();

      const newDeferred =
        createDeferred<ReturnType<typeof createRefreshResponse>>();

      mockPost
        .mockReturnValueOnce(oldDeferred.promise)
        .mockReturnValueOnce(newDeferred.promise);

      const oldRequest =
        tokenRefreshService.refresh();

      tokenService.setTokens(newSessionTokens);

      const newRequest =
        tokenRefreshService.refresh();

      expect(oldRequest).not.toBe(newRequest);

      expect(mockPost).toHaveBeenCalledTimes(2);

      oldDeferred.resolve(createRefreshResponse());

      await expect(oldRequest).rejects.toThrow();

      expect(
        tokenRefreshService.isRefreshing()
      ).toBe(true);

      newDeferred.resolve(createRefreshResponse());

      await expect(newRequest).resolves.toBe(
        rotatedTokens.accessToken
      );

      expect(
        tokenRefreshService.isRefreshing()
      ).toBe(false);
    });
  });

  // ==========================================
  // Mock mode protection
  // ==========================================

  describe('Mock mode protection', () => {
    it('should reject refresh in mock mode', async () => {
      mockEnv.ENABLE_MOCK_AUTH = true;

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toThrow(
        'Token refresh is disabled in mock mode.'
      );
    });

    it('should prevent live refresh API calls in mock mode', async () => {
      mockEnv.ENABLE_MOCK_AUTH = true;

      await expect(
        tokenRefreshService.refresh()
      ).rejects.toThrow();

      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('Logout and refresh coordination', () => {
    it('should acquire the logout lock without an active refresh', async () => {
      const id = tokenService.getSessionId();
      try {
        await expect(tokenRefreshService.beginLogout(id)).resolves.toBeUndefined();
        expect(mockPost).not.toHaveBeenCalled();
        expect(tokenRefreshService.isRefreshing()).toBe(false);
      } finally {
        tokenRefreshService.endLogout(id);
      }
    });

    it('should wait for an active refresh before completing logout coordination', async () => {
      const id = tokenService.getSessionId();
      const deferred = createDeferred<ReturnType<typeof createRefreshResponse>>();
      mockPost.mockReturnValue(deferred.promise);
      const refresh = tokenRefreshService.refresh();
      let completed = false;
      const coordination = tokenRefreshService.beginLogout(id).then(() => {
        completed = true;
      });
      try {
        await Promise.resolve();
        expect(completed).toBe(false);
        deferred.resolve(createRefreshResponse());
        await Promise.all([refresh, coordination]);
        expect(completed).toBe(true);
      } finally {
        deferred.resolve(createRefreshResponse());
        await Promise.allSettled([refresh, coordination]);
        tokenRefreshService.endLogout(id);
      }
    });

    it('should reject new refresh requests while logout is locked', async () => {
      const id = tokenService.getSessionId();
      try {
        await tokenRefreshService.beginLogout(id);
        await expect(tokenRefreshService.refresh()).rejects.toMatchObject({
          reason: 'TEMPORARY_FAILURE',
          message: 'Logout is in progress.',
        });
        expect(mockPost).not.toHaveBeenCalled();
      } finally {
        tokenRefreshService.endLogout(id);
      }
    });

    it('should expose the rotated refresh token after coordination', async () => {
      const id = tokenService.getSessionId();
      const deferred = createDeferred<ReturnType<typeof createRefreshResponse>>();
      mockPost.mockReturnValue(deferred.promise);
      const refresh = tokenRefreshService.refresh();
      const coordination = tokenRefreshService.beginLogout(id);
      try {
        deferred.resolve(createRefreshResponse());
        await Promise.all([refresh, coordination]);
        expect(tokenService.getRefreshToken()).toBe(rotatedTokens.refreshToken);
        expect(tokenService.getSessionId()).toBe(id);
        expect(mockPost).toHaveBeenCalledTimes(1);
      } finally {
        deferred.resolve(createRefreshResponse());
        await Promise.allSettled([refresh, coordination]);
        tokenRefreshService.endLogout(id);
      }
    });

    it.each([401, 500])(
      'should complete logout coordination after refresh HTTP %s',
      async (status) => {
        const id = tokenService.getSessionId();
        const deferred = createDeferred<ReturnType<typeof createRefreshResponse>>();
        mockPost.mockReturnValue(deferred.promise);
        const refresh = tokenRefreshService.refresh();
        const rejected = expect(refresh).rejects.toMatchObject({
          reason: status === 401 ? 'INVALID_SESSION' : 'TEMPORARY_FAILURE',
        });
        const coordination = tokenRefreshService.beginLogout(id);
        try {
          deferred.reject({ isAxiosError: true, response: { status } });
          await rejected;
          await expect(coordination).resolves.toBeUndefined();
          expect(tokenService.hasTokens()).toBe(status !== 401);
          expect(tokenService.getRefreshToken()).toBe(
            status === 401 ? null : initialTokens.refreshToken
          );
          expect(tokenService.getSessionId()).toBe(status === 401 ? id + 1 : id);
        } finally {
          deferred.reject(new Error('Test cleanup'));
          await Promise.allSettled([refresh, coordination, rejected]);
          tokenRefreshService.endLogout(id);
        }
      }
    );

    it('should allow refresh after releasing the logout lock', async () => {
      const id = tokenService.getSessionId();
      try {
        await tokenRefreshService.beginLogout(id);
        tokenRefreshService.endLogout(id);
        mockPost.mockResolvedValue(createRefreshResponse());
        await expect(tokenRefreshService.refresh()).resolves.toBe(rotatedTokens.accessToken);
        expect(mockPost).toHaveBeenCalledTimes(1);
      } finally {
        tokenRefreshService.endLogout(id);
      }
    });

    it('should reject coordination for an outdated session', async () => {
      const oldId = tokenService.getSessionId();
      tokenService.setTokens(newSessionTokens);
      await expect(tokenRefreshService.beginLogout(oldId)).rejects.toMatchObject({
        reason: 'SESSION_CHANGED',
      });
      mockPost.mockResolvedValue(createRefreshResponse());
      await expect(tokenRefreshService.refresh()).resolves.toBe(rotatedTokens.accessToken);
      expect(mockPost).toHaveBeenCalledWith('/auth/refresh', {
        refreshToken: newSessionTokens.refreshToken,
      });
    });

    it('should allow a new session to refresh while an old session is locked', async () => {
      const oldId = tokenService.getSessionId();
      try {
        await tokenRefreshService.beginLogout(oldId);
        tokenService.setTokens(newSessionTokens);
        mockPost.mockResolvedValue(createRefreshResponse());
        await expect(tokenRefreshService.refresh()).resolves.toBe(rotatedTokens.accessToken);
        expect(mockPost).toHaveBeenCalledWith('/auth/refresh', {
          refreshToken: newSessionTokens.refreshToken,
        });
      } finally {
        tokenRefreshService.endLogout(oldId);
      }
    });

    it('should preserve the new session lock when the old lock is released', async () => {
      const oldId = tokenService.getSessionId();
      await tokenRefreshService.beginLogout(oldId);
      tokenService.setTokens(newSessionTokens);
      const newId = tokenService.getSessionId();
      try {
        await tokenRefreshService.beginLogout(newId);
        tokenRefreshService.endLogout(oldId);
        await expect(tokenRefreshService.refresh()).rejects.toMatchObject({
          reason: 'TEMPORARY_FAILURE',
          message: 'Logout is in progress.',
        });
        expect(mockPost).not.toHaveBeenCalled();
      } finally {
        tokenRefreshService.endLogout(oldId);
        tokenRefreshService.endLogout(newId);
      }
    });
  });
});
