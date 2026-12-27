import axios from 'axios';

import type {
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from 'axios';

import { browserSessionService, isBrowserSessionCurrent } from '../services/browser-session.service';
import { env } from '../config/env';
import { useAuthStore } from '../stores/auth.store';

import {
  ApiError,
  normalizeApiError,
} from '../utils/api-error';

import { tokenService } from
  '../services/token.service';

import {
  tokenRefreshService,
  TokenRefreshError,
} from '../services/token-refresh.service';

// ==========================================
// Authentication Request Configuration
// ==========================================

export interface SessionBoundRequestConfig extends AxiosRequestConfig {
  _expectedSessionId: number;
}

interface AuthRequestConfig
  extends InternalAxiosRequestConfig {
  _expectedSessionId?: number;
  _retry?: boolean;
  _sessionId?: number;
  _tokenRevision?: number;
}

// ==========================================
// Public Authentication Endpoints
// ==========================================

function authPath(url?: string): string | undefined {
  return url?.split('?')[0].replace(/\/+$/, '');
}

function isLegacyLogoutEndpoint(url?: string): boolean {
  return authPath(url) === '/auth/logout';
}

function isBrowserLogoutEndpoint(url?: string): boolean {
  return authPath(url) === '/auth/browser/logout';
}

function isLogoutEndpoint(url?: string): boolean {
  return isLegacyLogoutEndpoint(url) || isBrowserLogoutEndpoint(url);
}

function isLogoutAllEndpoint(url?: string): boolean {
  const path = authPath(url);
  return path === '/auth/logout-all' || path === '/auth/browser/logout-all';
}

function isChangePasswordEndpoint(url?: string): boolean {
  const path = authPath(url);
  return path === '/auth/change-password' ||
    path === '/auth/browser/change-password';
}

function isPublicAuthEndpoint(url?: string): boolean {
  const path = authPath(url);
  return (
    path === '/auth/login' ||
    path === '/auth/refresh' ||
    path === '/auth/browser/login' ||
    path === '/auth/browser/refresh'
  );
}

// ==========================================
// Axios Client
// ==========================================

export const apiClient = axios.create({
  baseURL: env.API_BASE_URL,
  timeout: env.API_TIMEOUT,
  allowAbsoluteUrls: false,
  withCredentials: false,

  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

// ==========================================
// Request Interceptor
// ==========================================

apiClient.interceptors.request.use(
  (config: AuthRequestConfig) => {
    if (env.ENABLE_MOCK_AUTH) {
      throw new ApiError(
        'Live API requests are disabled in mock mode.',
        'FORBIDDEN',
        403
      );
    }

    const currentSessionId =
      tokenService.getSessionId();

    if (tokenService.getMode() === 'browser' &&
      !isPublicAuthEndpoint(config.url) && !isBrowserLogoutEndpoint(config.url) &&
      !isBrowserSessionCurrent()) {
      browserSessionService.reconcile();
      throw new ApiError('Authentication session has changed.', 'CANCELLED');
    }

    // A credential-changing request must never run against a newer login.
    if (
      config._expectedSessionId !== undefined &&
      config._expectedSessionId !== currentSessionId
    ) {
      throw new ApiError(
        'Authentication session has changed.',
        'CANCELLED'
      );
    }

    if (isLogoutAllEndpoint(config.url) && !tokenService.hasTokens()) {
      throw new ApiError('Authentication required.', 'UNAUTHORIZED', 401);
    }

    if (
      config._retry &&
      config._sessionId !== currentSessionId
    ) {
      throw new Error(
        'Authentication session has changed.'
      );
    }

    // A queued logout must never attach another session's credentials.
    if (isLegacyLogoutEndpoint(config.url)) {
      const payload = typeof config.data === 'string'
        ? JSON.parse(config.data)
        : config.data;

      if (!payload?.refreshToken ||
          payload.refreshToken !== tokenService.getRefreshToken()) {
        throw new Error('Authentication session has changed.');
      }
    }

    config._sessionId = currentSessionId;

    config._tokenRevision =
      tokenService.getSessionRevision();

    const accessToken =
      tokenService.getAccessToken();

    if (
      accessToken &&
      !isPublicAuthEndpoint(config.url) &&
      !isBrowserLogoutEndpoint(config.url)
    ) {
      config.headers.set(
        'Authorization',
        `Bearer ${accessToken}`
      );
    } else {
      config.headers.delete('Authorization');
    }

    if (env.ENABLE_DEBUG) {
      console.debug(
        '[API Request]',
        config.method?.toUpperCase()
      );
    }

    return config;
  },

  (error: unknown) => {
    return Promise.reject(
      normalizeApiError(error)
    );
  }
);

// ==========================================
// Response Interceptor
// ==========================================

apiClient.interceptors.response.use(
  (response) => {
    const config =
      response.config as AuthRequestConfig;

    if (tokenService.getMode() === 'browser' &&
      !isPublicAuthEndpoint(config.url) && !isBrowserLogoutEndpoint(config.url) &&
      !isBrowserSessionCurrent()) {
      browserSessionService.reconcile();
      return Promise.reject(new ApiError('Authentication session has changed.', 'CANCELLED'));
    }

    // Reject successful responses from old sessions.
    if (
      !isPublicAuthEndpoint(config.url) &&
      config._sessionId !== undefined &&
      config._sessionId !==
        tokenService.getSessionId()
    ) {
      return Promise.reject(
        isLogoutAllEndpoint(config.url)
          ? new ApiError('Authentication session has changed.', 'CANCELLED')
          : normalizeApiError(new Error('Authentication session has changed.'))
      );
    }

    if (env.ENABLE_DEBUG) {
      console.debug(
        '[API Response]',
        response.status
      );
    }

    return response;
  },

  async (error: unknown) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    if (axios.isAxiosError(error)) {
      const originalRequest =
        error.config as
          AuthRequestConfig | undefined;

      if (
        isLogoutAllEndpoint(originalRequest?.url) &&
        originalRequest?._sessionId !== undefined &&
        originalRequest._sessionId !== tokenService.getSessionId()
      ) {
        return Promise.reject(
          new ApiError('Authentication session has changed.', 'CANCELLED')
        );
      }

      if (originalRequest && tokenService.getMode() === 'browser' &&
        !isPublicAuthEndpoint(originalRequest.url) && !isBrowserLogoutEndpoint(originalRequest.url) &&
        !isBrowserSessionCurrent()) {
        browserSessionService.reconcile();
        return Promise.reject(new ApiError('Authentication session has changed.', 'CANCELLED'));
      }

      const canRefresh =
        !env.ENABLE_MOCK_AUTH &&
        error.response?.status === 401 &&
        originalRequest !== undefined &&
        !originalRequest._retry &&
        !originalRequest.signal?.aborted &&
        !isPublicAuthEndpoint(originalRequest.url) &&
        !isLogoutEndpoint(originalRequest.url) &&
        // Never refresh and replay credential-revocation requests.
        !isLogoutAllEndpoint(originalRequest.url) &&
        // A password change is a one-shot, sensitive operation.
        !isChangePasswordEndpoint(originalRequest.url) &&
        tokenService.hasTokens() &&
        originalRequest._sessionId ===
          tokenService.getSessionId();

      if (canRefresh && originalRequest) {
        originalRequest._retry = true;

        const sessionId =
          originalRequest._sessionId;

        try {
          let accessToken: string | null;

          // Reuse tokens refreshed by another request.
          if (
            originalRequest._tokenRevision !==
            tokenService.getSessionRevision()
          ) {
            accessToken =
              tokenService.getAccessToken();
          } else {
            accessToken =
              tokenService.getMode() === 'browser'
                ? await browserSessionService.refresh(sessionId)
                : await tokenRefreshService.refresh();
          }

          // Prevent cross-session request retries.
          if (
            !accessToken ||
            sessionId !==
              tokenService.getSessionId()
          ) {
            throw new Error(
              'Authentication session has changed.'
            );
          }

          // Do not retry cancelled requests.
          if (originalRequest.signal?.aborted) {
            throw new axios.CanceledError(
              'Request was cancelled.'
            );
          }

          originalRequest.headers.set(
            'Authorization',
            `Bearer ${accessToken}`
          );

          return apiClient.request(
            originalRequest
          );
        } catch (refreshError: unknown) {
          if (axios.isCancel(refreshError)) {
            return Promise.reject(refreshError);
          }

          const currentSessionId =
            tokenService.getSessionId();

          // Logout only the invalidated session.
          if (
            refreshError instanceof TokenRefreshError &&
            refreshError.reason === 'INVALID_SESSION' &&
            !tokenService.hasTokens() &&
            sessionId !== undefined &&
            currentSessionId === sessionId + 1 &&
            useAuthStore.getState().status ===
              'authenticated'
          ) {
            await useAuthStore
              .getState()
              .logout('expired');
          }

          // Preserve the actual refresh failure.
          return Promise.reject(refreshError);
        }
      }
    }

    const normalizedError =
      normalizeApiError(error);

    if (env.ENABLE_DEBUG) {
      console.error('[API Error]', {
        code: normalizedError.code,
        statusCode: normalizedError.statusCode,
      });
    }

    return Promise.reject(normalizedError);
  }
);
