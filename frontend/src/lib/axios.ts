import axios from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/auth.store';

import { env } from '../config/env';
import {
  ApiError,
  normalizeApiError,
} from '../utils/api-error';

import { tokenService } from '../services/token.service';
import { tokenRefreshService } from '../services/token-refresh.service';

interface AuthRequestConfig
  extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _sessionId?: number;
  _tokenRevision?: number;
}

function isPublicAuthEndpoint(url?: string): boolean {
  const path = url?.split('?')[0].replace(/\/+$/, '');

  return (
    path === '/auth/login' ||
    path === '/auth/refresh'
  );
}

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
// Request interceptor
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

    // Prevent retrying requests under another session.
    if (
      config._retry &&
      config._sessionId !== currentSessionId
    ) {
      throw new Error(
        'Authentication session has changed.'
      );
    }

    config._sessionId = currentSessionId;

    config._tokenRevision =
      tokenService.getSessionRevision();

    const accessToken =
      tokenService.getAccessToken();

    if (
      accessToken &&
      !isPublicAuthEndpoint(config.url)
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
    return Promise.reject(normalizeApiError(error));
  }
);

// ==========================================
// Response interceptor
// ==========================================

apiClient.interceptors.response.use(
  (response) => {
    if (env.ENABLE_DEBUG) {
      console.debug(
        '[API Response]',
        response.status
      );
    }

    return response;
  },

  async (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const originalRequest =
        error.config as AuthRequestConfig | undefined;

      const canRefresh =
        !env.ENABLE_MOCK_AUTH &&
        error.response?.status === 401 &&
        originalRequest !== undefined &&
        !originalRequest._retry &&
        !isPublicAuthEndpoint(originalRequest.url) &&
        tokenService.hasTokens() &&
        originalRequest._sessionId ===
          tokenService.getSessionId();

      if (canRefresh && originalRequest) {
        originalRequest._retry = true;

        const sessionId =
          originalRequest._sessionId;

        try {
          let accessToken: string | null;

          // Another request may have already refreshed
          // the access token.
          if (
            originalRequest._tokenRevision !==
            tokenService.getSessionRevision()
          ) {
            accessToken =
              tokenService.getAccessToken();
          } else {
            accessToken =
              await tokenRefreshService.refresh();
          }

          // Reject stale requests after logout or login.
          if (
            !accessToken ||
            sessionId !== tokenService.getSessionId()
          ) {
            throw new Error(
              'Authentication session has changed.'
            );
          }

          originalRequest.headers.set(
            'Authorization',
            `Bearer ${accessToken}`
          );

          return apiClient.request(originalRequest);
        } 
        
        catch {
  const currentSessionId =
    tokenService.getSessionId();

  if (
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

  return Promise.reject(
    normalizeApiError(error)
  );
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