import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

import { env } from '../config/env';
import { queryClient } from '../lib/query-client';

import type { Role } from '../constants/roles';

import type {
  AuthUser,
  AuthStatus,
} from '../types/auth.types';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
}

interface AuthActions {
  mockLogin: (role: Role) => Promise<void>;
  logout: () => Promise<void>;
  reset: () => Promise<void>;
}

type AuthStore = AuthState & AuthActions;

const initialState: AuthState = {
  user: null,
  status: 'unauthenticated',
};

async function clearSessionCache() {
  await queryClient.cancelQueries();
  queryClient.clear();
}

export const useAuthStore =
  create<AuthStore>()(
    devtools(
      (set) => ({
        ...initialState,

        mockLogin: async (role) => {
          if (
            !env.IS_DEVELOPMENT ||
            !env.ENABLE_MOCK_AUTH
          ) {
            throw new Error(
              'Mock authentication is disabled.'
            );
          }

          set(initialState);

          await clearSessionCache();

          const mockUser: AuthUser = {
            id: `mock-${role.toLowerCase()}`,

            name: `Demo ${role}`,

            email:
              `${role.toLowerCase()}@example.com`,

            role,
          };

          set({
            user: mockUser,
            status: 'authenticated',
          });
        },

        logout: async () => {
          set(initialState);

          await clearSessionCache();
        },

        reset: async () => {
          set(initialState);

          await clearSessionCache();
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