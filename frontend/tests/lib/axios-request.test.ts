import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type {
  AxiosAdapter,
  InternalAxiosRequestConfig,
} from 'axios';

import { apiClient } from '../../src/lib/axios';
import { tokenService } from '../../src/services/token.service';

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

vi.mock('../../src/stores/auth.store', () => ({
  useAuthStore: {
    getState: vi.fn(() => ({
      status: 'authenticated',
      logout: vi.fn(),
    })),
  },
}));

interface AuthRequestConfig
  extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _sessionId?: number;
  _tokenRevision?: number;
}

const initialTokens = {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
};

const rotatedTokens = {
  accessToken: 'rotated-access-token',
  refreshToken: 'rotated-refresh-token',
};

const originalAdapter = apiClient.defaults.adapter;

const mockAdapter = vi.fn<AxiosAdapter>();

describe('Axios Request Interceptor', () => {
  beforeEach(() => {
    mockEnv.ENABLE_MOCK_AUTH = false;
    mockEnv.ENABLE_DEBUG = false;

    tokenService.clearTokens();

    mockAdapter.mockReset();

    mockAdapter.mockImplementation(
      async (config) => ({
        data: { success: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    );

    apiClient.defaults.adapter = mockAdapter;
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;

    tokenService.clearTokens();

    vi.restoreAllMocks();
  });

  function getRequestConfig(): AuthRequestConfig {
    const call = mockAdapter.mock.calls[0];

    if (!call) {
      throw new Error('No API request was captured.');
    }

    return call[0] as AuthRequestConfig;
  }

  // ==========================================
  // Axios configuration
  // ==========================================

  describe('Axios configuration', () => {
    it('should use the configured API base URL', () => {
      expect(apiClient.defaults.baseURL).toBe(
        mockEnv.API_BASE_URL
      );
    });

    it('should use the configured request timeout', () => {
      expect(apiClient.defaults.timeout).toBe(
        mockEnv.API_TIMEOUT
      );
    });

    it('should disable absolute URL overrides', () => {
      expect(
        apiClient.defaults.allowAbsoluteUrls
      ).toBe(false);
    });

    it('should disable credential cookies', () => {
      expect(
        apiClient.defaults.withCredentials
      ).toBe(false);
    });
  });

  // ==========================================
  // JWT authorization
  // ==========================================

  describe('JWT authorization', () => {
    it('should attach the access token to GET requests', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.get('/students');

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${initialTokens.accessToken}`
      );
    });

    it('should attach the access token to POST requests', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.post('/students', {
        name: 'Test Student',
      });

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${initialTokens.accessToken}`
      );
    });

    it('should attach the access token to PATCH requests', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.patch('/students/123', {
        name: 'Updated Student',
      });

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${initialTokens.accessToken}`
      );
    });

    it('should attach the access token to DELETE requests', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.delete('/students/123');

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${initialTokens.accessToken}`
      );
    });

    it('should not attach authorization without tokens', async () => {
      await apiClient.get('/students');

      expect(
        getRequestConfig().headers.has('Authorization')
      ).toBe(false);
    });

    it('should use the latest rotated access token', async () => {
      tokenService.setTokens(initialTokens);

      const revision =
        tokenService.getSessionRevision();

      tokenService.replaceTokens(
        rotatedTokens,
        revision
      );

      await apiClient.get('/students');

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${rotatedTokens.accessToken}`
      );
    });

    it('should never use the refresh token for authorization', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.get('/students');

      expect(
        getRequestConfig().headers.get('Authorization')
      ).not.toContain(initialTokens.refreshToken);
    });

    it('should overwrite a stale authorization header', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.get('/students', {
        headers: {
          Authorization: 'Bearer stale-token',
        },
      });

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${initialTokens.accessToken}`
      );
    });

    it('should remove a stale header after logout', async () => {
      tokenService.setTokens(initialTokens);
      tokenService.clearTokens();

      await apiClient.get('/students', {
        headers: {
          Authorization: 'Bearer old-token',
        },
      });

      expect(
        getRequestConfig().headers.has('Authorization')
      ).toBe(false);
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
      'should not attach authorization to %s',
      async (endpoint) => {
        tokenService.setTokens(initialTokens);

        await apiClient.post(endpoint, {});

        expect(
          getRequestConfig().headers.has(
            'Authorization'
          )
        ).toBe(false);
      }
    );

    it('should attach authorization to the current user endpoint', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.get('/auth/me');

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${initialTokens.accessToken}`
      );
    });

    it('should attach authorization to the logout endpoint', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.post('/auth/logout', {
        refreshToken: initialTokens.refreshToken,
      });

      expect(
        getRequestConfig().headers.get('Authorization')
      ).toBe(
        `Bearer ${initialTokens.accessToken}`
      );
    });
  });

  describe('Logout credential protection', () => {
    it('should reject logout without a refresh token', async () => {
      tokenService.setTokens(initialTokens);

      await expect(
        apiClient.post('/auth/logout')
      ).rejects.toBeDefined();

      expect(mockAdapter).not.toHaveBeenCalled();
    });

    it('should reject logout with a mismatched refresh token', async () => {
      tokenService.setTokens(initialTokens);

      await expect(
        apiClient.post('/auth/logout', {
          refreshToken: rotatedTokens.refreshToken,
        })
      ).rejects.toBeDefined();

      expect(mockAdapter).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // Session tracking
  // ==========================================

  describe('Session tracking', () => {
    it('should attach the current session ID', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.get('/students');

      expect(
        getRequestConfig()._sessionId
      ).toBe(tokenService.getSessionId());
    });

    it('should attach the current token revision', async () => {
      tokenService.setTokens(initialTokens);

      await apiClient.get('/students');

      expect(
        getRequestConfig()._tokenRevision
      ).toBe(tokenService.getSessionRevision());
    });

    it('should reject a retry from an older session', async () => {
      tokenService.setTokens(initialTokens);

      const oldSessionId =
        tokenService.getSessionId();

      tokenService.setTokens(rotatedTokens);

      const staleRequest = {
        url: '/students',
        method: 'get',
        _retry: true,
        _sessionId: oldSessionId,
      };

      await expect(
        apiClient.request(staleRequest)
      ).rejects.toBeDefined();

      expect(mockAdapter).not.toHaveBeenCalled();
    });

    it('should allow a retry within the current session', async () => {
      tokenService.setTokens(initialTokens);

      const retryRequest = {
        url: '/students',
        method: 'get',
        _retry: true,
        _sessionId: tokenService.getSessionId(),
      };

      await apiClient.request(retryRequest);

      expect(mockAdapter).toHaveBeenCalledTimes(1);
    });
  });

  // ==========================================
  // Mock mode protection
  // ==========================================

  describe('Mock mode protection', () => {
    it('should reject live API requests in mock mode', async () => {
      mockEnv.ENABLE_MOCK_AUTH = true;

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockAdapter).not.toHaveBeenCalled();
    });

    it('should block live login requests in mock mode', async () => {
      mockEnv.ENABLE_MOCK_AUTH = true;

      await expect(
        apiClient.post('/auth/login', {})
      ).rejects.toBeDefined();

      expect(mockAdapter).not.toHaveBeenCalled();
    });

    it('should block live requests even when tokens exist', async () => {
      mockEnv.ENABLE_MOCK_AUTH = true;

      tokenService.setTokens(initialTokens);

      await expect(
        apiClient.get('/students')
      ).rejects.toBeDefined();

      expect(mockAdapter).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // Debug logging
  // ==========================================

  describe('Debug logging security', () => {
    it('should not expose tokens in debug logs', async () => {
      mockEnv.ENABLE_DEBUG = true;

      tokenService.setTokens(initialTokens);

      const debugSpy = vi
        .spyOn(console, 'debug')
        .mockImplementation(() => {});

      await apiClient.get('/students');

      const logs = JSON.stringify(
        debugSpy.mock.calls
      );

      expect(debugSpy).toHaveBeenCalled();

      expect(logs).not.toContain(
        initialTokens.accessToken
      );

      expect(logs).not.toContain(
        initialTokens.refreshToken
      );
    });

    it('should not produce debug logs when disabled', async () => {
      mockEnv.ENABLE_DEBUG = false;

      const debugSpy = vi
        .spyOn(console, 'debug')
        .mockImplementation(() => {});

      await apiClient.get('/students');

      expect(debugSpy).not.toHaveBeenCalled();
    });
  });
});