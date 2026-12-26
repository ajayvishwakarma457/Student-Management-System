import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { authApiService } from
  '../../src/services/auth.service';

import { ROLES } from
  '../../src/constants/roles';

import type { AuthUser } from
  '../../src/types/auth.types';

// ==========================================
// Axios Client Mock
// ==========================================

const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}));

vi.mock('../../src/lib/axios', () => ({
  apiClient: {
    get: mockGet,
    post: mockPost,
  },
}));

// ==========================================
// Test Fixtures
// ==========================================

const validUser: AuthUser = {
  id: 'user-101',
  name: 'Admin User',
  email: 'admin@example.com',
  role: ROLES.ADMIN,
};

function createResponse(user: unknown = validUser) {
  return {
    data: {
      success: true,
      message: 'User retrieved successfully.',
      data: user,
    },
  };
}

// ==========================================
// Current User API Tests
// ==========================================

describe('Authentication API Service', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  describe('getCurrentUser', () => {
    // ======================================
    // Test 1: Successful retrieval
    // ======================================

    it('should return the authenticated user', async () => {
      mockGet.mockResolvedValue(
        createResponse()
      );

      const user =
        await authApiService.getCurrentUser();

      expect(user).toEqual(validUser);
    });

    // ======================================
    // Test 2: Endpoint and cancellation
    // ======================================

    it('should call the correct endpoint with the abort signal', async () => {
      const controller = new AbortController();

      mockGet.mockResolvedValue(
        createResponse()
      );

      await authApiService.getCurrentUser(
        controller.signal
      );

      expect(mockGet).toHaveBeenCalledTimes(1);

      expect(mockGet).toHaveBeenCalledWith(
        '/auth/me',
        {
          signal: controller.signal,
        }
      );

      expect(mockPost).not.toHaveBeenCalled();
    });

    // ======================================
    // Test 3: Unsuccessful API response
    // ======================================

    it('should reject an unsuccessful API response', async () => {
      mockGet.mockResolvedValue({
        data: {
          success: false,
          message: 'Request failed.',
          data: validUser,
        },
      });

      await expect(
        authApiService.getCurrentUser()
      ).rejects.toThrow(
        'Unable to retrieve authenticated user.'
      );
    });

    // ======================================
    // Test 4: Missing user data
    // ======================================

    it('should reject missing user data', async () => {
      mockGet.mockResolvedValue({
        data: {
          success: true,
          message: 'User retrieved.',
        },
      });

      await expect(
        authApiService.getCurrentUser()
      ).rejects.toThrow(
        'Unable to retrieve authenticated user.'
      );
    });

    // ======================================
    // Test 5: Runtime user validation
    // ======================================

    it('should reject invalid user properties and roles', async () => {
      const invalidUsers = [
        {},
        { ...validUser, id: '' },
        { ...validUser, id: '   ' },
        { ...validUser, id: 123 },
        { ...validUser, name: '' },
        { ...validUser, name: '   ' },
        { ...validUser, email: 'invalid-email' },
        { ...validUser, role: 'SUPER_ADMIN' },
        { ...validUser, role: 'admin' },
        { ...validUser, role: null },
      ];

      for (const invalidUser of invalidUsers) {
        mockGet.mockResolvedValue(
          createResponse(invalidUser)
        );

        await expect(
          authApiService.getCurrentUser()
        ).rejects.toThrow(
          'Invalid authenticated user response.'
        );
      }
    });

    // ======================================
    // Test 6: HTTP 401 error
    // ======================================

    it('should propagate an unauthorized error', async () => {
      const error = Object.assign(
        new Error('Unauthorized'),
        {
          statusCode: 401,
          code: 'UNAUTHORIZED',
        }
      );

      mockGet.mockRejectedValue(error);

      await expect(
        authApiService.getCurrentUser()
      ).rejects.toBe(error);
    });

    // ======================================
    // Test 7: HTTP 403 error
    // ======================================

    it('should propagate a forbidden error', async () => {
      const error = Object.assign(
        new Error('Forbidden'),
        {
          statusCode: 403,
          code: 'FORBIDDEN',
        }
      );

      mockGet.mockRejectedValue(error);

      await expect(
        authApiService.getCurrentUser()
      ).rejects.toBe(error);
    });

    // ======================================
    // Test 8: HTTP 500 error
    // ======================================

    it('should propagate an internal server error', async () => {
      const error = Object.assign(
        new Error('Internal server error'),
        {
          statusCode: 500,
        }
      );

      mockGet.mockRejectedValue(error);

      await expect(
        authApiService.getCurrentUser()
      ).rejects.toBe(error);
    });

    // ======================================
    // Test 9: Network failure
    // ======================================

    it('should propagate a network failure', async () => {
      const error = new Error('Network error');

      mockGet.mockRejectedValue(error);

      await expect(
        authApiService.getCurrentUser()
      ).rejects.toBe(error);

      expect(mockGet).toHaveBeenCalledTimes(1);
    });
  });
  describe('logout', () => {
    const payload = { refreshToken: 'test-refresh-token' };
    const response = { success: true, message: 'Logged out successfully.' };

    it('should return the successful logout response', async () => {
      mockPost.mockResolvedValue({ data: response });
      expect(await authApiService.logout(payload)).toEqual(response);
    });

    it('should send a POST request to the logout endpoint', async () => {
      mockPost.mockResolvedValue({ data: response });
      await authApiService.logout(payload);
      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(mockPost).toHaveBeenCalledWith('/auth/logout', payload);
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('should pass the correct refresh token without modifying it', async () => {
      mockPost.mockResolvedValue({ data: response });
      const credentials = Object.freeze({ refreshToken: 'rotated-refresh-token' });
      await authApiService.logout(credentials);
      expect(mockPost).toHaveBeenCalledWith('/auth/logout', {
        refreshToken: 'rotated-refresh-token',
      });
    });

    it('should reject an unsuccessful logout response', async () => {
      mockPost.mockResolvedValue({ data: { success: false, message: 'Failed' } });
      await expect(authApiService.logout(payload)).rejects.toThrow('Unable to logout.');
    });

    it('should reject missing or invalid logout response data', async () => {
      for (const data of [undefined, null, {}, { success: 'true' }]) {
        mockPost.mockResolvedValue({ data });
        await expect(authApiService.logout(payload)).rejects.toThrow('Unable to logout.');
      }
    });

    it('should propagate an unauthorized error', async () => {
      const error = Object.assign(new Error('Unauthorized'), { statusCode: 401, code: 'UNAUTHORIZED' });
      mockPost.mockRejectedValue(error);
      await expect(authApiService.logout(payload)).rejects.toBe(error);
    });

    it('should propagate an internal server error', async () => {
      const error = Object.assign(new Error('Internal server error'), { statusCode: 500 });
      mockPost.mockRejectedValue(error);
      await expect(authApiService.logout(payload)).rejects.toBe(error);
    });

    it('should propagate a network failure without retrying', async () => {
      const error = new Error('Network error');
      mockPost.mockRejectedValue(error);
      await expect(authApiService.logout(payload)).rejects.toBe(error);
      expect(mockPost).toHaveBeenCalledTimes(1);
    });
  });
});
