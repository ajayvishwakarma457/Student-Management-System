import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

import { env } from '../config/env';
import { queryClient } from '../lib/query-client';
import { tokenService } from '../services/token.service';

import { browserAuthCoordinator, type BrowserSessionMarker } from '../services/browser-auth-coordinator.service';

import type {
  BrowserAuthSession,
  BrowserAuthStatus,
  AuthUser,
  AuthSession,
  SessionEndReason,
} from '../types/auth.types';

// ==========================================
// Authentication State
// ==========================================

interface AuthState {
  user: AuthUser | null;
  status: BrowserAuthStatus;
  browserMarker: BrowserSessionMarker | null;
  expiresAt: number | null;
  sessionEndReason: SessionEndReason;
}

// ==========================================
// Authentication Actions
// ==========================================

interface AuthActions {
  setSession: (session: AuthSession) => Promise<void>;
  setBrowserSession: (session: BrowserAuthSession, marker: BrowserSessionMarker, expectedSessionId: number) => Promise<void>;
  setRestoreStatus: (status: 'restoring' | 'restore-error') => void;

  updateUser: (
    user: AuthUser,
    expectedSessionId: number
  ) => Promise<void>;

  logout: (reason?: SessionEndReason) => Promise<void>;

  checkSession: () => Promise<void>;

  reset: () => Promise<void>;
}

type AuthStore = AuthState & AuthActions;

// ==========================================
// Initial State
// ==========================================

const initialState: AuthState = {
  user: null,
  status: 'unauthenticated',
  browserMarker: null,
  expiresAt: null,
  sessionEndReason: null,
};

let sessionRevision = 0;

// ==========================================
// Session Cache Cleanup
// ==========================================

async function clearSessionCache(revision: number) {
  await queryClient.cancelQueries();
  if (revision === sessionRevision) {
    queryClient.clear();
  }
}

// ==========================================
// Authentication Store
// ==========================================

export const useAuthStore = create<AuthStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ====================================
      // Set Session
      // ====================================

      setRestoreStatus: (status) => set({ ...initialState, status }),

      setBrowserSession: async (session, marker, expectedSessionId) => {
        if (env.ENABLE_MOCK_AUTH || marker.state !== 'active' ||
            !browserAuthCoordinator.isCurrent(marker) ||
            tokenService.getSessionId() !== expectedSessionId) {
          throw new Error('Authentication session has changed.');
        }
        const revision = ++sessionRevision;
        tokenService.clearTokens();
        const tokenRevision = tokenService.getSessionRevision();
        set({ ...initialState, status: 'restoring' });
        await clearSessionCache(revision);
        if (revision !== sessionRevision || !browserAuthCoordinator.isCurrent(marker) ||
            !tokenService.setBrowserTokens(session.tokens, tokenRevision)) {
          throw new Error('Authentication session has changed.');
        }
        set({ ...initialState, user: session.user, status: 'authenticated', browserMarker: marker });
      },

      setSession: async (session) => {
        if (
          env.ENABLE_MOCK_AUTH &&
          !import.meta.env.DEV
        ) {
          throw new Error(
            'Mock authentication is disabled.'
          );
        }

        if (
          !env.ENABLE_MOCK_AUTH &&
          (
            !session.tokens?.accessToken?.trim() ||
            !session.tokens?.refreshToken?.trim()
          )
        ) {
          throw new Error(
            'Authentication tokens are required.'
          );
        }

        const revision = ++sessionRevision;

        tokenService.clearTokens();

        set(initialState);

        await clearSessionCache(revision);

        if (revision !== sessionRevision) {
          return;
        }

        if (session.expiresAt <= Date.now()) {
          throw new Error(
            'Session has expired.'
          );
        }

        if (
          !env.ENABLE_MOCK_AUTH &&
          session.tokens
        ) {
          tokenService.setTokens(session.tokens);
        }

        set({
          user: session.user,
          status: 'authenticated',
          expiresAt: env.ENABLE_MOCK_AUTH
            ? session.expiresAt
            : null,
          sessionEndReason: null,
        });
      },

      // ====================================
      // Update Authenticated User
      // ====================================

      updateUser: async (
        user,
        expectedSessionId
      ) => {
        const {
          status,
          user: currentUser,
        } = get();

        // Do not synchronize mock sessions.
        if (env.ENABLE_MOCK_AUTH) {
          return;
        }

        // Require an authenticated session.
        if (
          status !== 'authenticated' ||
          !currentUser ||
          !tokenService.hasTokens()
        ) {
          return;
        }

        // Reject stale API responses.
        if (
          tokenService.getSessionId() !==
          expectedSessionId
        ) {
          return;
        }

        // Prevent cross-user synchronization.
        if (currentUser.id !== user.id) {
          return;
        }

        // Require reauthentication if permissions
        // have changed.
        if (currentUser.role !== user.role) {
          await get().logout('expired');
          return;
        }

        // Prevent unnecessary state updates.
        if (
          currentUser.name === user.name &&
          currentUser.email === user.email
        ) {
          return;
        }

        // Update only the authenticated user.
        set({
          user: { ...user },
        });
      },

      // ====================================
      // Logout
      // ====================================

      logout: async (reason = 'logout') => {
        const revision = ++sessionRevision;

        tokenService.clearTokens();

        set({
          ...initialState,
          sessionEndReason: reason,
        });

        await clearSessionCache(revision);
      },

      // ====================================
      // Check Session
      // ====================================

      checkSession: async () => {
        const { status, expiresAt } = get();

        if (status !== 'authenticated') {
          return;
        }

        // Preserve mock session expiration.
        if (env.ENABLE_MOCK_AUTH) {
          if (
            expiresAt !== null &&
            Date.now() >= expiresAt
          ) {
            await get().logout('expired');
          }

          return;
        }

        // Real session token availability.
        if (!tokenService.hasTokens()) {
          await get().logout('expired');
        }
      },

      // ====================================
      // Reset
      // ====================================

      reset: async () => {
        await get().logout(null);
      },
    }),

    {
      name: 'SMS Auth Store',

      enabled:
        env.IS_DEVELOPMENT &&
        env.ENABLE_MOCK_AUTH,
    }
  )
);