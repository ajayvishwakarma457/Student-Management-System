import { useMutation } from '@tanstack/react-query';

import { env } from '../config/env';
import { authApiService } from '../services/auth.service';
import { tokenService } from '../services/token.service';
import { useAuthStore } from '../stores/auth.store';

import type {
  LoginApiRequest,
} from '../types/auth-api.types';

import type {
  AuthSession,
} from '../types/auth.types';

// Prevent an older login response from replacing
// a newer login attempt.
let loginAttemptRevision = 0;

export function useRealLogin() {
  return useMutation({
    mutationKey: ['auth', 'login', 'real'],

    // Authentication requests must not automatically retry.
    retry: false,

    // Remove sensitive mutation data when it becomes unused.
    gcTime: 0,

    mutationFn: async (
      credentials: LoginApiRequest
    ) => {
      if (env.ENABLE_MOCK_AUTH) {
        throw new Error(
          'Real authentication is disabled in mock mode.'
        );
      }

      const attemptRevision = ++loginAttemptRevision;

      const initialSessionId =
        tokenService.getSessionId();

      const result = await authApiService.login({
        email: credentials.email.trim(),
        password: credentials.password,
      });

      // Reject stale login responses.
      if (
        attemptRevision !== loginAttemptRevision ||
        initialSessionId !== tokenService.getSessionId()
      ) {
        throw new Error(
          'Authentication attempt is no longer active.'
        );
      }

      const session: AuthSession = {
        user: result.user,

        tokens: {
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },

        // Compatibility with the existing AuthSession type.
        expiresAt: Date.now() + 15 * 60 * 1000,
      };

      await useAuthStore
        .getState()
        .setSession(session);

      const authState = useAuthStore.getState();

      if (
        attemptRevision !== loginAttemptRevision ||
        authState.status !== 'authenticated' ||
        !tokenService.hasTokens()
      ) {
        throw new Error(
          'Authentication session is no longer active.'
        );
      }

      // Return only user details.
      // Do not return JWT tokens to the mutation cache.
      return result.user;
    },
  });
}