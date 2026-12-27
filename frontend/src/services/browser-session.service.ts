import { env } from '../config/env';
import { useAuthStore } from '../stores/auth.store';
import { tokenService } from './token.service';
import { tokenRefreshService, TokenRefreshError } from './token-refresh.service';
import { browserAuthCoordinator, BrowserAuthCoordinationError } from './browser-auth-coordinator.service';
import { authApiService } from './auth.service';
import { ApiError } from '../utils/api-error';
import type { LoginApiRequest } from '../types/auth-api.types';

const changed = () => new TokenRefreshError('SESSION_CHANGED', 'Authentication session has changed.');
let restoring: Promise<void> | null = null;
let refresh: { sessionId: number; promise: Promise<string> } | null = null;

export function isBrowserSessionCurrent(): boolean {
  const { browserMarker, status } = useAuthStore.getState();
  return status === 'authenticated' && browserMarker?.state === 'active' &&
    browserAuthCoordinator.isCurrent(browserMarker);
}

function requireSession(sessionId: number) {
  const state = useAuthStore.getState();
  if (tokenService.getSessionId() !== sessionId || !isBrowserSessionCurrent() || !state.browserMarker || !state.user) throw changed();
  return { marker: state.browserMarker, user: state.user };
}

async function clearIfSame(sessionId: number) {
  if (tokenService.getSessionId() === sessionId) await useAuthStore.getState().logout('expired');
}

async function restore() {
  if (env.ENABLE_MOCK_AUTH || useAuthStore.getState().status === 'authenticated') return;
  const sessionId = tokenService.getSessionId();
  useAuthStore.getState().setRestoreStatus('restoring');
  try {
    const marker = browserAuthCoordinator.read();
    if (marker?.state !== 'active') {
      if (tokenService.getSessionId() === sessionId) await useAuthStore.getState().logout(null);
      return;
    }
    await browserAuthCoordinator.refresh(marker, async () => {
      if (tokenService.getSessionId() !== sessionId) throw changed();
      const accessToken = await tokenRefreshService.requestBrowserAccessToken();
      const user = await tokenRefreshService.requestBrowserUser(accessToken);
      await useAuthStore.getState().setBrowserSession({ user, tokens: { accessToken } }, marker, sessionId);
    });
  } catch (error) {
    const state = useAuthStore.getState();
    if (state.status !== 'restoring' || tokenService.getSessionId() !== sessionId) {
      // A failed commit may already have cleared the old tokens.
      if (state.status === 'restoring' && !tokenService.hasTokens()) state.setRestoreStatus('restore-error');
      return;
    }
    if ((error instanceof TokenRefreshError && error.reason === 'INVALID_SESSION') ||
        (error instanceof BrowserAuthCoordinationError && error.reason !== 'UNAVAILABLE')) {
      await clearIfSame(sessionId);
    } else {
      state.setRestoreStatus('restore-error');
    }
  }
}

export const browserSessionService = {
  restore(): Promise<void> {
    if (restoring) return restoring;
    const operation = restore().finally(() => { if (restoring === operation) restoring = null; });
    restoring = operation;
    return operation;
  },

  async login(credentials: LoginApiRequest) {
    const sessionId = tokenService.getSessionId();
    try {
      const expected = browserAuthCoordinator.read();
      const { value } = await browserAuthCoordinator.login(expected, async () => {
        if (tokenService.getSessionId() !== sessionId) throw changed();
        return authApiService.browserLogin(credentials);
      }, async (marker, result) => {
        await useAuthStore.getState().setBrowserSession(
          { user: result.user, tokens: { accessToken: result.accessToken } }, marker, sessionId
        );
      });
      return value.user;
    } catch (error) {
      if (!isBrowserSessionCurrent() && useAuthStore.getState().status !== 'unauthenticated') {
        await useAuthStore.getState().logout(null);
      }
      if (error instanceof ApiError) throw new ApiError(
        error.code === 'UNAUTHORIZED' ? 'Invalid email or password.' : 'Unable to sign in. Please try again.',
        error.code, error.statusCode
      );
      throw new ApiError('Unable to sign in. Please try again.', 'UNKNOWN_ERROR');
    }
  },

  refresh(sessionId = tokenService.getSessionId()): Promise<string> {
    if (refresh?.sessionId === sessionId) return refresh.promise;
    const operation = (async () => {
      try {
        const { marker, user } = requireSession(sessionId);
        return await browserAuthCoordinator.refresh(marker, async () => {
          requireSession(sessionId);
          const revision = tokenService.getSessionRevision();
          const accessToken = await tokenRefreshService.requestBrowserAccessToken();
          const currentUser = await tokenRefreshService.requestBrowserUser(accessToken);
          if (currentUser.id !== user.id || currentUser.role !== user.role) {
            throw new TokenRefreshError('INVALID_SESSION', 'Authentication identity has changed.');
          }
          requireSession(sessionId);
          if (!tokenService.replaceBrowserTokens({ accessToken }, revision)) throw changed();
          return accessToken;
        });
      } catch (error) {
        if (!isBrowserSessionCurrent() || (error instanceof TokenRefreshError && error.reason === 'INVALID_SESSION')) {
          await clearIfSame(sessionId);
        }
        throw error;
      }
    })().finally(() => { if (refresh?.promise === operation) refresh = null; });
    refresh = { sessionId, promise: operation };
    return operation;
  },

  reconcile() {
    if (tokenService.getMode() === 'browser' && !isBrowserSessionCurrent()) {
      void clearIfSame(tokenService.getSessionId());
    }
  },

  async logout(sessionId: number) {
    try {
      const { marker } = requireSession(sessionId);
      await browserAuthCoordinator.logout(marker, async () => {
        if (tokenService.getSessionId() !== sessionId) throw changed();
        await authApiService.browserLogout(sessionId);
      });
      return true;
    } catch {
      return false;
    } finally {
      if (tokenService.getSessionId() === sessionId) await useAuthStore.getState().logout();
    }
  },

  async revoke<T>(sessionId: number, perform: () => Promise<T>, definitive: (error: unknown) => boolean): Promise<T> {
    try {
      const { marker } = requireSession(sessionId);
      const result = await browserAuthCoordinator.revoke(marker, async () => {
        requireSession(sessionId);
        return perform();
      }, definitive);
      if (tokenService.getSessionId() === sessionId) await useAuthStore.getState().logout(null);
      return result;
    } catch (error) {
      if (!isBrowserSessionCurrent()) await clearIfSame(sessionId);
      throw error;
    }
  },
};
