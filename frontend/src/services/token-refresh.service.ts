import axios from 'axios';

import { env } from '../config/env';
import { tokenService } from './token.service';

import type { AuthTokens } from './token.service';
import { parseAuthUser } from '../features/auth/schemas/auth-user.schema';
import type { CurrentUserApiResponse } from '../types/auth-api.types';
import type { BrowserRefreshTokenApiResponse } from '../types/auth-api.types';

// ==========================================
// Refresh API Response
// ==========================================

interface RefreshResponse {
  success: boolean;
  message: string;
  data: AuthTokens;
}

interface RefreshOperation {
  revision: number;
  promise: Promise<string>;
}

// ==========================================
// Refresh Error Classification
// ==========================================

export type RefreshFailureReason =
  | 'INVALID_SESSION'
  | 'TEMPORARY_FAILURE'
  | 'INVALID_RESPONSE'
  | 'SESSION_CHANGED';

export class TokenRefreshError extends Error {
  constructor(
    public readonly reason: RefreshFailureReason,
    message: string,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = 'TokenRefreshError';
  }
}

// ==========================================
// Dedicated Refresh Client
// ==========================================

const refreshClient = axios.create({
  baseURL: env.API_BASE_URL,
  timeout: env.API_TIMEOUT,
  allowAbsoluteUrls: false,
  withCredentials: false,

  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

let activeRefresh: RefreshOperation | null = null;
const logoutSessions = new Set<number>();
const passwordChangeSessions = new Set<number>();
const logoutAllSessions = new Set<number>();

// ==========================================
// Classify Refresh Failure
// ==========================================

function classifyRefreshError(
  error: unknown
): TokenRefreshError {
  if (error instanceof TokenRefreshError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const statusCode = error.response?.status;

    if (statusCode === 401) {
      return new TokenRefreshError(
        'INVALID_SESSION',
        'Authentication session has expired.',
        statusCode
      );
    }

    return new TokenRefreshError(
      'TEMPORARY_FAILURE',
      'Unable to refresh authentication session.',
      statusCode
    );
  }

  return new TokenRefreshError(
    'TEMPORARY_FAILURE',
    'Unable to refresh authentication session.'
  );
}

// ==========================================
// Browser refresh transport (staged).
// Call only inside the forthcoming shared cookie-operation coordinator.
// Does not establish or mutate a session. No bearer or JS refresh token.
// Existing refresh() remains legacy until the coordinated cutover.
// ==========================================

async function requestBrowserAccessToken(): Promise<string> {
  if (env.ENABLE_MOCK_AUTH) {
    throw new TokenRefreshError(
      'TEMPORARY_FAILURE',
      'Token refresh is disabled in mock mode.'
    );
  }

  try {
    const { data: result } =
      await refreshClient.post<BrowserRefreshTokenApiResponse>(
        '/auth/browser/refresh',
        {},
        { withCredentials: true }
      );

    if (
      result?.success !== true ||
      typeof result.data?.accessToken !== 'string' ||
      !result.data.accessToken.trim()
    ) {
      throw new TokenRefreshError(
        'INVALID_RESPONSE',
        'Invalid browser token refresh response.'
      );
    }

    return result.data.accessToken;
  } catch (error: unknown) {
    throw classifyRefreshError(error);
  }
}

// ==========================================
// Execute Token Refresh
// ==========================================

async function executeRefresh(
  refreshToken: string,
  revision: number
): Promise<string> {
  try {
    const response =
      await refreshClient.post<RefreshResponse>(
        '/auth/refresh',
        { refreshToken }
      );

    const result = response.data;
    const data = result?.data;

    if (
      result?.success !== true ||
      typeof data?.accessToken !== 'string' ||
      typeof data?.refreshToken !== 'string' ||
      !data.accessToken.trim() ||
      !data.refreshToken.trim()
    ) {
      throw new TokenRefreshError(
        'INVALID_RESPONSE',
        'Invalid token refresh response.'
      );
    }

    const updated = tokenService.replaceTokens(
      {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      },
      revision
    );

    if (!updated) {
      throw new TokenRefreshError(
        'SESSION_CHANGED',
        'Authentication session has changed.'
      );
    }

    return data.accessToken;
  } catch (error: unknown) {
    const refreshError =
      classifyRefreshError(error);

    // Never modify a newer session.
    if (
      tokenService.getSessionRevision() !== revision
    ) {
      throw new TokenRefreshError(
        'SESSION_CHANGED',
        'Authentication session has changed.'
      );
    }

    // Clear tokens only when authentication
    // has been definitively rejected.
    if (
      refreshError.reason === 'INVALID_SESSION'
    ) {
      tokenService.clearTokens();
    }

    throw refreshError;
  }
}

// ==========================================
// Token Refresh Service
// ==========================================

export const tokenRefreshService = {
  // Staged transport only; not wired to the application until coordination.
  requestBrowserAccessToken,

  async requestBrowserUser(accessToken: string) {
    if (env.ENABLE_MOCK_AUTH) throw new TokenRefreshError('TEMPORARY_FAILURE', 'Live authentication disabled.');
    try {
      const { data } = await refreshClient.get<CurrentUserApiResponse>('/auth/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (data?.success !== true || !data.data) throw new TokenRefreshError('INVALID_RESPONSE', 'Invalid user response.');
      return parseAuthUser(data.data);
    } catch (error) {
      throw classifyRefreshError(error);
    }
  },

  async beginLogout(sessionId: number): Promise<void | false> {
    if (tokenService.getSessionId() !== sessionId) {
      throw new TokenRefreshError('SESSION_CHANGED', 'Authentication session has changed.');
    }
    // Do not compete with a pending all-session revocation.
    if (logoutAllSessions.has(sessionId)) return false;
    logoutSessions.add(sessionId);
    const pending = activeRefresh;
    if (pending?.revision === tokenService.getSessionRevision()) {
      // Wait for rotation before capturing the token to revoke.
      await pending.promise.catch(() => undefined);
    }
  },

  endLogout(sessionId: number): void {
    logoutSessions.delete(sessionId);
  },

  async beginPasswordChange(sessionId: number): Promise<void> {
    if (tokenService.getSessionId() !== sessionId) {
      throw new TokenRefreshError(
        'SESSION_CHANGED', 'Authentication session has changed.'
      );
    }

    if (logoutSessions.has(sessionId) || passwordChangeSessions.has(sessionId) || logoutAllSessions.has(sessionId)) {
      throw new TokenRefreshError(
        'TEMPORARY_FAILURE', 'Another authentication operation is in progress.'
      );
    }

    // Separate from logout: one operation must not release the other's lock.
    passwordChangeSessions.add(sessionId);
    const pending = activeRefresh;
    if (pending?.revision === tokenService.getSessionRevision()) {
      await pending.promise.catch(() => undefined);
    }
  },

  endPasswordChange(sessionId: number): void {
    passwordChangeSessions.delete(sessionId);
  },

  async beginLogoutAll(sessionId: number): Promise<void> {
    if (tokenService.getSessionId() !== sessionId) {
      throw new TokenRefreshError('SESSION_CHANGED', 'Authentication session has changed.');
    }

    if (
      logoutSessions.has(sessionId) ||
      passwordChangeSessions.has(sessionId) ||
      logoutAllSessions.has(sessionId)
    ) {
      throw new TokenRefreshError(
        'TEMPORARY_FAILURE', 'Another authentication operation is in progress.'
      );
    }

    // Acquire before waiting so no new refresh can start during revocation.
    logoutAllSessions.add(sessionId);
    const pending = activeRefresh;
    if (pending?.revision === tokenService.getSessionRevision()) {
      await pending.promise.catch(() => undefined);
    }
  },

  endLogoutAll(sessionId: number): void {
    logoutAllSessions.delete(sessionId);
  },

  isLogoutInProgress(sessionId: number): boolean {
    return logoutSessions.has(sessionId);
  },

  refresh(): Promise<string> {
    if (logoutAllSessions.has(tokenService.getSessionId())) {
      return Promise.reject(new TokenRefreshError(
        'TEMPORARY_FAILURE', 'Logout all sessions is in progress.'
      ));
    }

    if (logoutSessions.has(tokenService.getSessionId())) {
      return Promise.reject(new TokenRefreshError(
        'TEMPORARY_FAILURE', 'Logout is in progress.'
      ));
    }

    if (passwordChangeSessions.has(tokenService.getSessionId())) {
      return Promise.reject(new TokenRefreshError(
        'TEMPORARY_FAILURE', 'Password change is in progress.'
      ));
    }

    if (env.ENABLE_MOCK_AUTH) {
      return Promise.reject(
        new Error(
          'Token refresh is disabled in mock mode.'
        )
      );
    }

    const revision =
      tokenService.getSessionRevision();

    // Reuse an existing refresh operation.
    if (activeRefresh?.revision === revision) {
      return activeRefresh.promise;
    }

    const refreshToken =
      tokenService.getRefreshToken();

    if (!refreshToken) {
      return Promise.reject(
        new TokenRefreshError(
          'INVALID_SESSION',
          'Refresh token is unavailable.'
        )
      );
    }

    const promise = executeRefresh(
      refreshToken,
      revision
    ).finally(() => {
      if (activeRefresh?.promise === promise) {
        activeRefresh = null;
      }
    });

    activeRefresh = {
      revision,
      promise,
    };

    return promise;
  },

  isRefreshing(): boolean {
    return (
      activeRefresh !== null &&
      activeRefresh.revision ===
        tokenService.getSessionRevision()
    );
  },
};
