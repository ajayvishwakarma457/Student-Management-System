import axios from 'axios';

import { env } from '../config/env';
import { tokenService } from './token.service';
import type { AuthTokens } from './token.service';

interface RefreshResponse {
  success: boolean;
  message: string;
  data: AuthTokens;
}

interface RefreshOperation {
  revision: number;
  promise: Promise<string>;
}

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

async function executeRefresh(
  refreshToken: string,
  revision: number
): Promise<string> {
  try {
    const response = await refreshClient.post<RefreshResponse>(
      '/auth/refresh',
      { refreshToken }
    );

    const { success, data } = response.data;

    if (
      !success ||
      typeof data?.accessToken !== 'string' ||
      typeof data?.refreshToken !== 'string' ||
      !data.accessToken.trim() ||
      !data.refreshToken.trim()
    ) {
      throw new Error('Invalid token refresh response.');
    }

    const updated = tokenService.replaceTokens(
      data,
      revision
    );

    if (!updated) {
      throw new Error(
        'Authentication session has changed.'
      );
    }

    return data.accessToken;
  } catch {
    if (
      tokenService.getSessionRevision() === revision
    ) {
      tokenService.clearTokens();
    }

    throw new Error(
      'Unable to refresh authentication session.'
    );
  }
}

export const tokenRefreshService = {
  refresh(): Promise<string> {
    if (env.ENABLE_MOCK_AUTH) {
      return Promise.reject(
        new Error('Token refresh is disabled in mock mode.')
      );
    }

    const revision = tokenService.getSessionRevision();

    if (activeRefresh?.revision === revision) {
      return activeRefresh.promise;
    }

    const refreshToken = tokenService.getRefreshToken();

    if (!refreshToken) {
      return Promise.reject(
        new Error('Refresh token is unavailable.')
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