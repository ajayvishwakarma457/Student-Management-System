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

import type {
  ChangePasswordApiRequest,
  ChangePasswordApiResponse,
} from '../types/auth-api.types';

type Operation = {
  id: number;
  sessionId: number;
};

// Only opaque IDs enter the TanStack mutation cache. Passwords are held
// briefly in memory, consumed once, and never persisted or logged here.
let nextOperationId = 0;
const pendingCredentials = new Map<number, ChangePasswordApiRequest>();
const activeSessions = new Set<number>();

function sessionChanged(): ApiError {
  return new ApiError(
    'Authentication session has changed. Please sign in again.',
    'CANCELLED'
  );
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

    return new ApiError(
      'Another authentication operation is in progress. Please try again.',
      'CONFLICT',
      409
    );
  }

  const apiError = normalizeApiError(error);

  // Discard raw HTTP errors, response fields and server-supplied messages.
  // A password or token must never appear in mutation state or error causes.
  switch (apiError.code) {
    case 'VALIDATION_ERROR':
      return new ApiError(
        'Check your current password and the new password requirements.',
        'VALIDATION_ERROR',
        apiError.statusCode
      );
    case 'UNAUTHORIZED':
      return new ApiError(
        'Current password is incorrect or your session is no longer valid.',
        'UNAUTHORIZED',
        apiError.statusCode
      );
    case 'FORBIDDEN':
      return new ApiError('Password change is not permitted.', 'FORBIDDEN', apiError.statusCode);
    case 'RATE_LIMIT':
      return new ApiError('Too many requests. Please try again later.', 'RATE_LIMIT', apiError.statusCode);
    case 'CONFLICT':
      return new ApiError('Password change could not be completed due to a conflict.', 'CONFLICT', apiError.statusCode);
    case 'CANCELLED':
      return sessionChanged();
    case 'NETWORK_ERROR':
    case 'TIMEOUT':
    case 'SERVER_ERROR':
      return new ApiError(
        'Could not confirm the password change. Sign in again to verify before retrying.',
        apiError.code,
        apiError.statusCode
      );
    default:
      return new ApiError(
        'Could not confirm the password change. Sign in again to verify before retrying.',
        'UNKNOWN_ERROR',
        apiError.statusCode
      );
  }
}

async function executeChangePassword(
  operation: Operation
): Promise<ChangePasswordApiResponse> {
  const { id, sessionId } = operation;
  const payload = pendingCredentials.get(id);
  pendingCredentials.delete(id);

  if (!payload || !isCurrentSession(sessionId)) {
    throw sessionChanged();
  }

  if (tokenService.getMode() === 'browser') {
    try {
      return await browserSessionService.revoke(
        sessionId,
        () => authApiService.browserChangePassword(payload, sessionId),
        (error) => error instanceof ApiError &&
          (error.code === 'VALIDATION_ERROR' || error.code === 'FORBIDDEN' || error.code === 'RATE_LIMIT')
      );
    } catch (error) {
      throw sanitizeFailure(error);
    }
  }
  let locked = false;

  try {
    // Let existing refresh rotation settle; prevent new refresh requests
    // until the password operation has finished.
    await tokenRefreshService.beginPasswordChange(sessionId);
    locked = true;

    if (
      !isCurrentSession(sessionId) ||
      tokenRefreshService.isLogoutInProgress(sessionId)
    ) {
      throw sessionChanged();
    }

    await authApiService.changePassword(payload, sessionId);

    // The server revokes the old session after a successful change.
    // Never clear a different login, even if the request finished late.
    if (!isCurrentSession(sessionId)) {
      throw sessionChanged();
    }

    // Local cleanup only: no redundant server logout using revoked tokens.
    // null avoids showing a misleading "session expired" or logout reason.
    await useAuthStore.getState().logout(null);

    return {
      success: true,
      message: 'Password changed successfully. Please log in again.',
    };
  } catch (error: unknown) {
    // An already-running refresh may have definitively invalidated this
    // session before the password request started. Reconcile local state.
    if (
      tokenService.getSessionId() === sessionId + 1 &&
      !tokenService.hasTokens() &&
      useAuthStore.getState().status === 'authenticated'
    ) {
      await useAuthStore.getState().logout('expired');
    }

    throw sanitizeFailure(error);
  } finally {
    if (locked) tokenRefreshService.endPasswordChange(sessionId);
  }
}

export function useChangePassword() {
  const mutation = useMutation({
    mutationKey: ['auth', 'change-password'],
    mutationFn: executeChangePassword,
    retry: false,
    networkMode: 'always',
    gcTime: 0,
  });

  async function changePassword(
    payload: ChangePasswordApiRequest
  ): Promise<ChangePasswordApiResponse> {
    // Capture the session at invocation, not in the delayed mutation function.
    if (env.ENABLE_MOCK_AUTH) {
      throw new ApiError(
        'Password changes require a real authenticated session.',
        'FORBIDDEN',
        403
      );
    }

    const sessionId = tokenService.getSessionId();
    if (!isCurrentSession(sessionId)) {
      throw new ApiError('Authentication required.', 'UNAUTHORIZED', 401);
    }

    if (activeSessions.has(sessionId)) {
      throw new ApiError('Password change is already in progress.', 'CONFLICT', 409);
    }

    const id = ++nextOperationId;
    activeSessions.add(sessionId);

    try {
      pendingCredentials.set(id, {
        currentPassword: payload.currentPassword,
        newPassword: payload.newPassword,
      });
      return await mutation.mutateAsync({ id, sessionId });
    } finally {
      pendingCredentials.delete(id);
      activeSessions.delete(sessionId);
    }
  }

  return {
    mutateAsync: changePassword,
    isPending: mutation.isPending,
    error: mutation.error,
    data: mutation.data,
    reset: mutation.reset,
  };
}
