import { apiClient } from '../lib/axios';
import type { SessionBoundRequestConfig } from '../lib/axios';
import { tokenService } from './token.service';

import { parseAuthUser } from
  '../features/auth/schemas/auth-user.schema';

import type {
  LoginApiRequest,
  LoginApiResponse,
  LoginApiData,
  BrowserLoginApiData,
  BrowserLoginApiResponse,
  CurrentUserApiResponse,
  CurrentUserApiData,
  LogoutApiRequest,
  LogoutApiResponse,
  ChangePasswordApiRequest,
  ChangePasswordApiResponse,
  LogoutAllApiResponse,
} from '../types/auth-api.types';

// ==========================================
// Authentication API Service
// ==========================================

export const authApiService = {
  // ========================================
  // Login
  // ========================================

  async login(
    payload: LoginApiRequest
  ): Promise<LoginApiData> {
    const { data } =
      await apiClient.post<LoginApiResponse>(
        '/auth/login',
        payload
      );

    if (
      data?.success !== true ||
      typeof data.data?.accessToken !== 'string' ||
      !data.data.accessToken.trim() ||
      typeof data.data?.refreshToken !== 'string' ||
      !data.data.refreshToken.trim()
    ) {
      throw new Error('Invalid login response.');
    }

    const user = parseAuthUser(data.data.user);

    return {
      accessToken: data.data.accessToken,
      refreshToken: data.data.refreshToken,
      user,
    };
  },

  // ========================================
  // Get Current Authenticated User
  // ========================================

  async getCurrentUser(
    signal?: AbortSignal
  ): Promise<CurrentUserApiData> {
    const { data } =
      await apiClient.get<CurrentUserApiResponse>(
        '/auth/me',
        { signal }
      );

    if (data?.success !== true || !data.data) {
      throw new Error(
        'Unable to retrieve authenticated user.'
      );
    }

    return parseAuthUser(data.data);
  },

  // ========================================
  // Logout
  // ========================================

  async logout(
    payload: LogoutApiRequest
  ): Promise<LogoutApiResponse> {
    const { data } =
      await apiClient.post<LogoutApiResponse>(
        '/auth/logout',
        payload
      );

    if (data?.success !== true) {
      throw new Error('Unable to logout.');
    }

    return data;
  },

  // ========================================
  // Change Password
  // ========================================

  async changePassword(
    payload: ChangePasswordApiRequest,
    expectedSessionId = tokenService.getSessionId()
  ): Promise<ChangePasswordApiResponse> {
    const config: SessionBoundRequestConfig = {
      _expectedSessionId: expectedSessionId,
    };

    const { data } =
      await apiClient.post<ChangePasswordApiResponse>(
        '/auth/change-password',
        payload,
        config
      );

    if (data?.success !== true) {
      throw new Error('Unable to change password.');
    }

    return data;
  },

  // ========================================
  // Logout All Sessions
  // ========================================

  async logoutAll(
    expectedSessionId = tokenService.getSessionId()
  ): Promise<LogoutAllApiResponse> {
    const config: SessionBoundRequestConfig = {
      _expectedSessionId: expectedSessionId,
    };

    const { data } =
      await apiClient.post<LogoutAllApiResponse>(
        '/auth/logout-all',
        undefined,
        config
      );

    if (data?.success !== true) {
      throw new Error(
        'Unable to logout all sessions.'
      );
    }

    return data;
  },

  // ========================================
  // Browser API (staged; do not wire into UI
  // until cookie operations are coordinated)
  // ========================================

  async browserLogin(
    payload: LoginApiRequest
  ): Promise<BrowserLoginApiData> {
    const { data } =
      await apiClient.post<BrowserLoginApiResponse>(
        '/auth/browser/login',
        payload,
        { withCredentials: true }
      );

    if (
      data?.success !== true ||
      typeof data.data?.accessToken !== 'string' ||
      !data.data.accessToken.trim()
    ) {
      throw new Error('Invalid browser login response.');
    }

    return {
      accessToken: data.data.accessToken,
      user: parseAuthUser(data.data.user),
    };
  },

  async browserLogout(
    expectedSessionId: number
  ): Promise<LogoutApiResponse> {
    const config: SessionBoundRequestConfig = {
      withCredentials: true,
      _expectedSessionId: expectedSessionId,
    };

    const { data } =
      await apiClient.post<LogoutApiResponse>(
        '/auth/browser/logout',
        {},
        config
      );

    if (data?.success !== true) {
      throw new Error('Unable to logout.');
    }

    return data;
  },

  async browserChangePassword(
    payload: ChangePasswordApiRequest,
    expectedSessionId: number
  ): Promise<ChangePasswordApiResponse> {
    const config: SessionBoundRequestConfig = {
      withCredentials: true,
      _expectedSessionId: expectedSessionId,
    };

    const { data } =
      await apiClient.post<ChangePasswordApiResponse>(
        '/auth/browser/change-password',
        payload,
        config
      );

    if (data?.success !== true) {
      throw new Error('Unable to change password.');
    }

    return data;
  },

  async browserLogoutAll(
    expectedSessionId: number
  ): Promise<LogoutAllApiResponse> {
    const config: SessionBoundRequestConfig = {
      withCredentials: true,
      _expectedSessionId: expectedSessionId,
    };

    const { data } =
      await apiClient.post<LogoutAllApiResponse>(
        '/auth/browser/logout-all',
        undefined,
        config
      );

    if (data?.success !== true) {
      throw new Error('Unable to logout all sessions.');
    }

    return data;
  },
};
