import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { apiClient } from '../../src/lib/axios';
import { tokenService } from '../../src/services/token.service';
import { TokenRefreshError } from '../../src/services/token-refresh.service';

const { mockEnv, mockRefresh, mockLogout } =
  vi.hoisted(() => ({
    mockEnv: {
      API_BASE_URL: 'http://localhost:5000/api/v1',
      API_TIMEOUT: 15000,
      ENABLE_MOCK_AUTH: false,
      ENABLE_DEBUG: false,
      IS_DEVELOPMENT: true,
    },

    mockRefresh: vi.fn(),
    mockLogout: vi.fn(),
  }));

vi.mock('../../src/config/env', () => ({
  env: mockEnv,
}));

vi.mock(
  '../../src/services/token-refresh.service',
  async (importOriginal) => ({
    ...await importOriginal<typeof import('../../src/services/token-refresh.service')>(),
    tokenRefreshService: {
      refresh: mockRefresh,
    },
  })
);

vi.mock('../../src/stores/auth.store', () => ({
  useAuthStore: {
    getState: () => ({
      status: 'authenticated',
      logout: mockLogout,
    }),
  },
}));

const initialTokens = {
  accessToken: 'initial-access-token',
  refreshToken: 'initial-refresh-token',
};

const rotatedTokens = {
  accessToken: 'rotated-access-token',
  refreshToken: 'rotated-refresh-token',
};

const originalAdapter = apiClient.defaults.adapter;

const mockAdapter = vi.fn<AxiosAdapter>();

function createResponse(
  config: InternalAxiosRequestConfig,
  status = 200
): AxiosResponse {
  return {
    data: {
      success: true,
      data: [],
    },
    status,
    statusText: 'OK',
    headers: {},
    config,
  };
}

function createApiError(
  config: InternalAxiosRequestConfig,
  status: number
): AxiosError {
  return new AxiosError(
    `Request failed with status ${status}`,
    status >= 500
      ? 'ERR_BAD_RESPONSE'
      : 'ERR_BAD_REQUEST',
    config,
    undefined,
    {
      data: {
        success: false,
        message: `HTTP error ${status}`,
      },
      status,
      statusText: `HTTP ${status}`,
      headers: {},
      config,
    }
  );
}

function simulateExpiredToken() {
  mockAdapter
    .mockImplementationOnce(async (config) => {
      throw createApiError(config, 401);
    })
    .mockImplementation(async (config) =>
      createResponse(config)
    );
}

describe('Axios Response Interceptor', () => {
  beforeEach(() => {
    mockEnv.ENABLE_MOCK_AUTH = false;
    mockEnv.ENABLE_DEBUG = false;

    mockAdapter.mockReset();
    mockRefresh.mockReset();
    mockLogout.mockReset();

    tokenService.clearTokens();
    tokenService.setTokens(initialTokens);

    mockLogout.mockImplementation(async () => {
      tokenService.clearTokens();
    });

    mockRefresh.mockImplementation(async () => {
      const revision =
        tokenService.getSessionRevision();

      tokenService.replaceTokens(
        rotatedTokens,
        revision
      );

      return rotatedTokens.accessToken;
    });

    mockAdapter.mockImplementation(
      async (config) => createResponse(config)
    );

    apiClient.defaults.adapter = mockAdapter;
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;

    tokenService.clearTokens();

    vi.restoreAllMocks();
  });

  // ==========================================
  // Successful responses
  // ==========================================

  describe('Successful responses', () => {
    it('should return a successful response', async () => {
      const response =
        await apiClient.get('/students');

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
    });

    it('should preserve response data', async () => {
      const response =
        await apiClient.get('/students');

      expect(response.data.data).toEqual([]);
    });

    it('should not refresh a valid session', async () => {
      await apiClient.get('/students');

      expect(mockRefresh).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // Automatic token refresh
  // ==========================================

  describe('Automatic token refresh', () => {
    it('should refresh after a 401 response', async () => {
      simulateExpiredToken();

      await apiClient.get('/students');

      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });

    it('should retry the original request', async () => {
      simulateExpiredToken();

      await apiClient.get('/students');

      expect(mockAdapter).toHaveBeenCalledTimes(2);
    });

    it('should return the successful retried response', async () => {
      simulateExpiredToken();

      const response =
        await apiClient.get('/students');

      expect(response.status).toBe(200);
    });

    it('should retry using the rotated access token', async () => {
      simulateExpiredToken();

      await apiClient.get('/students');

      const retriedConfig =
        mockAdapter.mock.calls[1][0];

      expect(
        retriedConfig.headers.get('Authorization')
      ).toBe(
        `Bearer ${rotatedTokens.accessToken}`
      );
    });

    it('should preserve the original request URL', async () => {
      simulateExpiredToken();

      await apiClient.get('/students/123');

      expect(
        mockAdapter.mock.calls[1][0].url
      ).toBe('/students/123');
    });

    it('should preserve the original request method', async () => {
      simulateExpiredToken();

      await apiClient.patch('/students/123', {
        name: 'Updated Student',
      });

      expect(
        mockAdapter.mock.calls[1][0].method
      ).toBe('patch');
    });

    it('should preserve the original request payload', async () => {
      simulateExpiredToken();

      const payload = {
        name: 'Test Student',
        email: 'student@example.com',
      };

      await apiClient.post('/students', payload);

      const retriedConfig =
        mockAdapter.mock.calls[1][0];

      expect(
        JSON.parse(retriedConfig.data)
      ).toEqual(payload);
    });

    it('should preserve query parameters', async () => {
      simulateExpiredToken();

      const params = {
        page: 2,
        limit: 20,
      };

      await apiClient.get('/students', {
        params,
      });

      expect(
        mockAdapter.mock.calls[1][0].params
      ).toEqual(params);
    });
  });

  // ==========================================
  // Refresh failure handling
  // ==========================================

  describe('Refresh failure handling', () => {
    it('should reject when token refresh fails', async () => {
      simulateExpiredToken();

      mockRefresh.mockImplementation(async () => {
        tokenService.clearTokens();

        throw new TokenRefreshError('INVALID_SESSION', 'Authentication session has expired.', 401);
      });

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();
    });

    it('should not retry after refresh failure', async () => {
      simulateExpiredToken();

      mockRefresh.mockImplementation(async () => {
        tokenService.clearTokens();

        throw new TokenRefreshError('INVALID_SESSION', 'Authentication session has expired.', 401);
      });

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockAdapter).toHaveBeenCalledTimes(1);
    });

    it('should logout when refresh fails and tokens are cleared', async () => {
      simulateExpiredToken();

      mockRefresh.mockImplementation(async () => {
        tokenService.clearTokens();

        throw new TokenRefreshError('INVALID_SESSION', 'Authentication session has expired.', 401);
      });

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockLogout).toHaveBeenCalledWith(
        'expired'
      );
    });

    it('should preserve tokens and propagate a temporary refresh failure', async () => {
      simulateExpiredToken();

      mockRefresh.mockRejectedValue(
        new TokenRefreshError('TEMPORARY_FAILURE', 'Refresh unavailable.', 503)
      );

      await expect(apiClient.get('/students')).rejects.toMatchObject({
        reason: 'TEMPORARY_FAILURE',
        statusCode: 503,
      });

      expect(tokenService.getAccessToken()).toBe(initialTokens.accessToken);
      expect(tokenService.getRefreshToken()).toBe(initialTokens.refreshToken);
      expect(mockLogout).not.toHaveBeenCalled();
      expect(mockAdapter).toHaveBeenCalledTimes(1);
    });

    it('should leave no tokens after refresh failure', async () => {
      simulateExpiredToken();

      mockRefresh.mockImplementation(async () => {
        tokenService.clearTokens();

        throw new TokenRefreshError('INVALID_SESSION', 'Authentication session has expired.', 401);
      });

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(tokenService.hasTokens()).toBe(false);
    });
  });

  // ==========================================
  // Infinite retry protection
  // ==========================================

  describe('Infinite retry protection', () => {
    it('should retry an unauthorized request only once', async () => {
      mockAdapter.mockImplementation(
        async (config) => {
          throw createApiError(config, 401);
        }
      );

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockAdapter).toHaveBeenCalledTimes(2);

      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });

    it('should reject when the retried request fails', async () => {
      mockAdapter.mockImplementation(
        async (config) => {
          throw createApiError(config, 401);
        }
      );

      await expect(
        apiClient.get('/students')
      ).rejects.toMatchObject({
        statusCode: 401,
      });
    });
  });

  // ==========================================
  // Public authentication endpoints
  // ==========================================

  describe('Public authentication endpoints', () => {
    it.each([
      '/auth/login',
      '/auth/refresh',
      '/auth/login/',
      '/auth/login?source=web',
    ])(
      'should not refresh after a 401 from %s',
      async (endpoint) => {
        mockAdapter.mockImplementation(
          async (config) => {
            throw createApiError(config, 401);
          }
        );

        await expect(
          apiClient.post(endpoint, {})
        ).rejects.toBeDefined();

        expect(mockRefresh).not.toHaveBeenCalled();

        expect(mockAdapter).toHaveBeenCalledTimes(1);
      }
    );
  });

  // ==========================================
  // Other HTTP errors
  // ==========================================

  describe('HTTP error handling', () => {
    it.each([400, 403, 404, 409, 422, 429, 500, 503])(
      'should not refresh after HTTP %s',
      async (status) => {
        mockAdapter.mockImplementation(
          async (config) => {
            throw createApiError(config, status);
          }
        );

        await expect(
          apiClient.get('/students')
        ).rejects.toMatchObject({
          statusCode: status,
        });

        expect(mockRefresh).not.toHaveBeenCalled();

        expect(mockAdapter).toHaveBeenCalledTimes(1);
      }
    );

    it('should not refresh after a network error', async () => {
      mockAdapter.mockImplementation(
        async (config) => {
          throw new AxiosError(
            'Network Error',
            'ERR_NETWORK',
            config
          );
        }
      );

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockRefresh).not.toHaveBeenCalled();
    });

    it('should not refresh after a timeout', async () => {
      mockAdapter.mockImplementation(
        async (config) => {
          throw new AxiosError(
            'Request timed out',
            'ECONNABORTED',
            config
          );
        }
      );

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockRefresh).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // Session protection
  // ==========================================

  describe('Session protection', () => {
    it('should not refresh without authentication tokens', async () => {
      tokenService.clearTokens();

      mockAdapter.mockImplementation(
        async (config) => {
          throw createApiError(config, 401);
        }
      );

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockRefresh).not.toHaveBeenCalled();
    });

    it('should not refresh an unauthorized request from an old session', async () => {
      mockAdapter.mockImplementation(
        async (config) => {
          tokenService.setTokens(rotatedTokens);

          throw createApiError(config, 401);
        }
      );

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockRefresh).not.toHaveBeenCalled();

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );
    });

    it('should reuse a token already refreshed by another request', async () => {
      mockAdapter.mockImplementationOnce(
        async (config) => {
          tokenService.replaceTokens(
            rotatedTokens,
            tokenService.getSessionRevision()
          );

          throw createApiError(config, 401);
        }
      );

      const response =
        await apiClient.get('/students');

      expect(response.status).toBe(200);

      expect(mockRefresh).not.toHaveBeenCalled();

      expect(mockAdapter).toHaveBeenCalledTimes(2);
    });

    it('should prevent retry after a new login during refresh', async () => {
      simulateExpiredToken();

      const newSessionTokens = {
        accessToken: 'new-session-access-token',
        refreshToken: 'new-session-refresh-token',
      };

      mockRefresh.mockImplementation(async () => {
        tokenService.setTokens(newSessionTokens);

        return rotatedTokens.accessToken;
      });

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockAdapter).toHaveBeenCalledTimes(1);

      expect(mockLogout).not.toHaveBeenCalled();

      expect(tokenService.getAccessToken()).toBe(
        newSessionTokens.accessToken
      );
    });

    it('should prevent retry after logout during refresh', async () => {
      simulateExpiredToken();

      mockRefresh.mockImplementation(async () => {
        tokenService.clearTokens();

        return rotatedTokens.accessToken;
      });

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockAdapter).toHaveBeenCalledTimes(1);

      expect(tokenService.hasTokens()).toBe(false);
    });
  });

  // ==========================================
  // Mock mode protection
  // ==========================================

  describe('Mock mode protection', () => {
    it('should block API requests in mock mode', async () => {
      mockEnv.ENABLE_MOCK_AUTH = true;

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockAdapter).not.toHaveBeenCalled();

      expect(mockRefresh).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // Debug logging security
  // ==========================================

  describe('Debug logging security', () => {
    it('should not expose tokens in error logs', async () => {
      mockEnv.ENABLE_DEBUG = true;

      const errorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      mockAdapter.mockImplementation(
        async (config) => {
          throw createApiError(config, 403);
        }
      );

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(errorSpy).toHaveBeenCalled();

      const logs = JSON.stringify(
        errorSpy.mock.calls
      );

      expect(logs).not.toContain(
        initialTokens.accessToken
      );

      expect(logs).not.toContain(
        initialTokens.refreshToken
      );
    });
  });
});