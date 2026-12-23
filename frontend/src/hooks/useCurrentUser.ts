import { useQuery } from '@tanstack/react-query';

import { env } from '../config/env';
import { authApiService } from '../services/auth.service';
import { tokenService } from '../services/token.service';
import { useAuthStore } from '../stores/auth.store';

import type { AuthUser } from '../types/auth.types';

// ==========================================
// Current User Query Result
// ==========================================

export interface CurrentUserQueryResult {
  user: AuthUser;
  sessionId: number;
}

// ==========================================
// Current User Hook
// ==========================================

export function useCurrentUser() {
  const status = useAuthStore(
    (state) => state.status
  );

  const sessionId = tokenService.getSessionId();

  return useQuery<CurrentUserQueryResult>({
    queryKey: [
      'auth',
      'current-user',
      sessionId,
    ],

    queryFn: async ({ signal }) => {
      if (
        env.ENABLE_MOCK_AUTH ||
        !tokenService.hasTokens() ||
        tokenService.getSessionId() !== sessionId
      ) {
        throw new Error(
          'Invalid authentication session.'
        );
      }

      const user =
        await authApiService.getCurrentUser();

      if (
        signal.aborted ||
        tokenService.getSessionId() !== sessionId
      ) {
        throw new Error(
          'Authentication session changed.'
        );
      }

      return {
        user,
        sessionId,
      };
    },

    enabled:
      !env.ENABLE_MOCK_AUTH &&
      status === 'authenticated' &&
      tokenService.hasTokens(),

    staleTime: 60 * 1000,

    gcTime: 0,

    retry: false,

    refetchOnWindowFocus: true,

    refetchOnReconnect: true,
  });
}