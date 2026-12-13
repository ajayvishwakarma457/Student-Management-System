import { useMutation } from '@tanstack/react-query';

import { useAuthStore } from '../../../stores';

import { authApi } from '../api/auth.api';

import type {
  LoginCredentials,
} from '../../../types/auth.types';

export function useAuth() {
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

  const setSession = useAuthStore(
    (state) => state.setSession
  );

  const logout = useAuthStore(
    (state) => state.logout
  );

  const loginMutation = useMutation({
    mutationFn: async (
      credentials: LoginCredentials
    ) => {
      const session =
        await authApi.login(credentials);

      await setSession(session);
    },

    retry: false,

    gcTime: 0,
  });

  return {
    user,

    status,

    expiresAt,

    sessionEndReason,

    isAuthenticated:
      status === 'authenticated' &&
      user !== null,

    login: loginMutation.mutateAsync,

    isLoggingIn: loginMutation.isPending,

    loginError: loginMutation.error,

    resetLogin: loginMutation.reset,

    logout,
  };
}