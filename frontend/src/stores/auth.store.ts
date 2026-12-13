import { create } from 'zustand';

import { devtools } from 'zustand/middleware';

import { env } from '../config/env';
import { queryClient } from '../lib/query-client';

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
  setSession: (
    session: AuthSession
  ) => Promise<void>;

  logout: (
    reason?: SessionEndReason
  ) => Promise<void>;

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

export const useAuthStore =
  create<AuthStore>()(
    devtools(
      (set, get) => ({
        ...initialState,

        setSession: async (session) => {
          if (
            !import.meta.env.DEV ||
            !env.ENABLE_MOCK_AUTH
          ) {
            throw new Error(
              'Mock authentication is disabled.'
            );
          }

          const revision = ++sessionRevision;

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

          set({
            user: session.user,
            status: 'authenticated',
            expiresAt: session.expiresAt,
            sessionEndReason: null,
          });
        },

        logout: async (reason = 'logout') => {
          ++sessionRevision;

          set({
            ...initialState,
            sessionEndReason: reason,
          });

          await clearSessionCache();
        },

        checkSession: async () => {
          const {
            status,
            expiresAt,
          } = get();

          if (
            status === 'authenticated' &&
            expiresAt !== null &&
            Date.now() >= expiresAt
          ) {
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