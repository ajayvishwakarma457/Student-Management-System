import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

import { env } from '../config/env';
import { queryClient } from '../lib/query-client';
import { tokenService } from '../services/token.service';

import type {
  AuthUser,
  AuthStatus,
  AuthSession,
  SessionEndReason,
} from '../types/auth.types';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
  expiresAt: number | null;
  sessionEndReason: SessionEndReason;
}

interface AuthActions {
  setSession: (session: AuthSession) => Promise<void>;

  logout: (reason?: SessionEndReason) => Promise<void>;

  checkSession: () => Promise<void>;

  reset: () => Promise<void>;
}

type AuthStore = AuthState & AuthActions;

const initialState: AuthState = {
  user: null,
  status: 'unauthenticated',
  expiresAt: null,
  sessionEndReason: null,
};

let sessionRevision = 0;

async function clearSessionCache() {
  await queryClient.cancelQueries();
  queryClient.clear();
}

export const useAuthStore = create<AuthStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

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

        await clearSessionCache();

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

      logout: async (reason = 'logout') => {
        ++sessionRevision;

        tokenService.clearTokens();

        set({
          ...initialState,
          sessionEndReason: reason,
        });

        await clearSessionCache();
      },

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