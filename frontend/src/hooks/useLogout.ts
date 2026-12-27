import { useMutation } from '@tanstack/react-query';
import { browserSessionService } from '../services/browser-session.service';
import { env } from '../config/env';
import { authApiService } from '../services/auth.service';
import { tokenService } from '../services/token.service';
import { tokenRefreshService } from '../services/token-refresh.service';
import { useAuthStore } from '../stores/auth.store';
import { ApiError } from '../utils/api-error';

export type LogoutResult = {
  serverRevocation: 'confirmed' | 'unconfirmed' | 'not-required';
};

const activeLogouts = new Map<number, Promise<LogoutResult>>();

async function executeLogout(sessionId: number): Promise<LogoutResult> {
  if (tokenService.getMode() === 'browser') {
    const confirmed = await browserSessionService.logout(sessionId);
    return { serverRevocation: confirmed ? 'confirmed' : 'unconfirmed' };
  }
  let serverRevocation: LogoutResult['serverRevocation'] = 'unconfirmed';
  let blockedByLogoutAll = false;

  try {
    if (env.ENABLE_MOCK_AUTH) {
      serverRevocation = 'not-required';
    } else {
      const acquired = await tokenRefreshService.beginLogout(sessionId);
      if (acquired === false) {
        blockedByLogoutAll = true;
        throw new ApiError('Logout all sessions is already in progress.', 'CONFLICT', 409);
      }
      if (tokenService.getSessionId() === sessionId) {
        const refreshToken = tokenService.getRefreshToken();
        if (refreshToken) {
          await authApiService.logout({ refreshToken });
          serverRevocation = 'confirmed';
        }
      }
    }
  } catch (error: unknown) {
    if (blockedByLogoutAll) throw error;
    // Never expose token-bearing Axios errors to mutation state.
    serverRevocation = 'unconfirmed';
  } finally {
    try {
      const currentSessionId = tokenService.getSessionId();
      // A rejected refresh can invalidate the original tokens before
      // the logout operation finishes. A new real login installs tokens
      // and advances the session ID again.
      const originalSessionInvalidated =
        !env.ENABLE_MOCK_AUTH &&
        currentSessionId === sessionId + 1 &&
        !tokenService.hasTokens();

      if (
        !blockedByLogoutAll &&
        (currentSessionId === sessionId || originalSessionInvalidated) &&
        useAuthStore.getState().status === 'authenticated'
      ) {
        await useAuthStore.getState().logout();
      }
    } finally {
      if (!blockedByLogoutAll) tokenRefreshService.endLogout(sessionId);
    }
  }

  return { serverRevocation };
}

function logoutSession(): Promise<LogoutResult> {
  const sessionId = tokenService.getSessionId();
  const existing = activeLogouts.get(sessionId);
  if (existing) return existing;
  if (useAuthStore.getState().status !== 'authenticated') {
    return Promise.resolve({ serverRevocation: 'not-required' });
  }
  const operation = executeLogout(sessionId).finally(() => {
    if (activeLogouts.get(sessionId) === operation) {
      activeLogouts.delete(sessionId);
    }
  });
  activeLogouts.set(sessionId, operation);
  return operation;
}

export function useLogout() {
  return useMutation({
    mutationKey: ['auth', 'logout'],
    mutationFn: logoutSession,
    retry: false,
    networkMode: 'always',
    gcTime: 0,
  });
}
