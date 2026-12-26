import { useMutation } from '@tanstack/react-query';

import { env } from '../../../config/env';

import { useAuthStore } from '../../../stores';

import { useRealLogin } from '../../../hooks/useLogin';
import { useLogout } from '../../../hooks/useLogout';
import type { SessionEndReason } from '../../../types/auth.types';

import { authApi } from '../api/auth.api';

import type {
  LoginCredentials,
} from '../../../types/auth.types';

export function useAuth() {
  // ========================================
  // Authentication State
  // ========================================

  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const expiresAt = useAuthStore(
    (state) => state.expiresAt
  );

  const sessionEndReason = useAuthStore(
    (state) => state.sessionEndReason
  );

  // ========================================
  // Authentication Actions
  // ========================================

  const setSession = useAuthStore(
    (state) => state.setSession
  );

  const localLogout = useAuthStore(
    (state) => state.logout
  );

  // ========================================
  // Mock Login Mutation
  // ========================================

  const mockLoginMutation = useMutation({
    mutationKey: ['auth', 'login', 'mock'],

    mutationFn: async (
      credentials: LoginCredentials
    ) => {
      if (!env.ENABLE_MOCK_AUTH) {
        throw new Error(
          'Mock authentication is disabled.'
        );
      }

      const session =
        await authApi.login(credentials);

      await setSession(session);
    },

    retry: false,

    gcTime: 0,
  });

  // ========================================
  // Real Login Mutation
  // ========================================

  const realLoginMutation = useRealLogin();
  const logoutMutation = useLogout();

  async function logout(reason: SessionEndReason = 'logout'): Promise<void> {
    if (reason !== 'logout') {
      await localLogout(reason);
      return;
    }

    await logoutMutation.mutateAsync();
  }

  function resetLogout(): void {
    logoutMutation.reset();
  }

  // ========================================
  // Select Authentication Mode
  // ========================================

  const loginMutation = env.ENABLE_MOCK_AUTH
    ? mockLoginMutation
    : realLoginMutation;

  // ========================================
  // Unified Login
  // ========================================

  async function login(
    credentials: LoginCredentials
  ): Promise<void> {
    if (env.ENABLE_MOCK_AUTH) {
      await mockLoginMutation.mutateAsync(
        credentials
      );

      return;
    }

    await realLoginMutation.mutateAsync(
      credentials
    );
  }

  // ========================================
  // Reset Login Mutation
  // ========================================

  function resetLogin(): void {
    mockLoginMutation.reset();
    realLoginMutation.reset();
  }

  // ========================================
  // Public Authentication Interface
  // ========================================

  return {
    user,

    status,

    expiresAt,

    sessionEndReason,

    isAuthenticated:
      status === 'authenticated' &&
      user !== null,

    login,

    isLoggingIn: loginMutation.isPending,

    loginError: loginMutation.error,

    resetLogin,

    logout,

    isLoggingOut: logoutMutation.isPending,

    logoutError: logoutMutation.error,

    logoutResult: logoutMutation.data,

    resetLogout,
  };
}
