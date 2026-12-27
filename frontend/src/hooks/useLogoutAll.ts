import { useMutation } from '@tanstack/react-query';

import { browserSessionService } from '../services/browser-session.service';
import { env } from '../config/env';
import { authApiService } from '../services/auth.service';
import { tokenService } from '../services/token.service';
import {
  tokenRefreshService,
  TokenRefreshError,
} from '../services/token-refresh.service';
import { useAuthStore } from '../stores/auth.store';
import { ApiError, normalizeApiError } from '../utils/api-error';
import type { LogoutAllApiResponse } from '../types/auth-api.types';

const activeSessions = new Set<number>();

function sessionChanged(): ApiError {
  return new ApiError('Authentication session has changed. Please sign in again.', 'CANCELLED');
}

function isCurrentSession(sessionId: number): boolean {
  return (
    tokenService.getSessionId() === sessionId &&
    tokenService.hasTokens() &&
    useAuthStore.getState().status === 'authenticated'
  );
}

function sanitizeFailure(error: unknown): ApiError {
  if (error instanceof TokenRefreshError) {
    if (error.reason === 'SESSION_CHANGED') return sessionChanged();
    return new ApiError('Another authentication operation is in progress.', 'CONFLICT', 409);
  }

  const apiError = normalizeApiError(error);

  // Never keep a raw response, request config, token or server message.
  if (apiError.code === 'CANCELLED') return sessionChanged();
  if (apiError.code === 'UNAUTHORIZED') {
    return new ApiError('Authentication required. All-session logout was not confirmed.', 'UNAUTHORIZED', apiError.statusCode);
  }
  if (apiError.code === 'FORBIDDEN') {
    return new ApiError('Logout all sessions is not permitted.', 'FORBIDDEN', apiError.statusCode);
  }
  if (apiError.code === 'RATE_LIMIT') {
    return new ApiError('Too many requests. Please try again later.', 'RATE_LIMIT', apiError.statusCode);
  }
  if (apiError.code === 'CONFLICT') {
    return new ApiError('Another authentication operation is in progress or a conflict occurred.', 'CONFLICT', apiError.statusCode);
  }

  return new ApiError(
    'Could not confirm logout from all sessions. Verify your session before retrying.',
    apiError.code,
    apiError.statusCode
  );
}

async function executeLogoutAll(sessionId: number): Promise<LogoutAllApiResponse> {
  if (!isCurrentSession(sessionId)) throw sessionChanged();

  if (tokenService.getMode() === 'browser') {
    try {
      return await browserSessionService.revoke(
        sessionId,
        () => authApiService.browserLogoutAll(sessionId),
        (error) => error instanceof ApiError &&
          (error.code === 'VALIDATION_ERROR' || error.code === 'FORBIDDEN' || error.code === 'RATE_LIMIT')
      );
    } catch (error) {
      throw sanitizeFailure(error);
    }
  }
  let locked = false;
  try {
    // Settle any already-running token rotation; block new refresh and
    // conflicting auth operations while all-session revocation is pending.
    await tokenRefreshService.beginLogoutAll(sessionId);
    locked = true;

    if (!isCurrentSession(sessionId)) throw sessionChanged();

    await authApiService.logoutAll(sessionId);
    if (!isCurrentSession(sessionId)) throw sessionChanged();

    // Only a confirmed backend success allows this mutation to sign out.
    // Do not call the normal logout API again.
    await useAuthStore.getState().logout(null);

    return {
      success: true,
      message: 'Logged out from all sessions successfully.',
    };
  } catch (error: unknown) {
    // A previously in-flight refresh can definitively invalidate the
    // initiating session. Reconcile that session, not a newer login.
    if (
      tokenService.getSessionId() === sessionId + 1 &&
      !tokenService.hasTokens() &&
      useAuthStore.getState().status === 'authenticated'
    ) {
      await useAuthStore.getState().logout('expired');
    }
    throw sanitizeFailure(error);
  } finally {
    if (locked) tokenRefreshService.endLogoutAll(sessionId);
  }
}

export function useLogoutAll() {
  const mutation = useMutation({
    mutationKey: ['auth', 'logout-all'],
    mutationFn: executeLogoutAll,
    retry: false,
    networkMode: 'always',
    gcTime: 0,
  });

  async function logoutAll(
    expectedSessionId = tokenService.getSessionId()
  ): Promise<LogoutAllApiResponse> {
    if (env.ENABLE_MOCK_AUTH) {
      throw new ApiError('Logout all sessions requires real authentication.', 'FORBIDDEN', 403);
    }

    if (expectedSessionId !== tokenService.getSessionId()) throw sessionChanged();
    if (!isCurrentSession(expectedSessionId)) {
      throw new ApiError('Authentication required.', 'UNAUTHORIZED', 401);
    }

    if (activeSessions.has(expectedSessionId)) {
      throw new ApiError('Logout all sessions is already in progress.', 'CONFLICT', 409);
    }

    activeSessions.add(expectedSessionId);
    try {
      // Capture session identity synchronously before the mutation can run.
      return await mutation.mutateAsync(expectedSessionId);
    } finally {
      activeSessions.delete(expectedSessionId);
    }
  }

  return {
    mutateAsync: logoutAll,
    isPending: mutation.isPending,
    error: mutation.error,
    data: mutation.data,
    reset: mutation.reset,
  };
}
