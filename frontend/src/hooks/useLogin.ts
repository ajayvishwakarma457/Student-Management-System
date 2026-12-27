import { useMutation } from '@tanstack/react-query';

import { env } from '../config/env';
import { browserSessionService } from '../services/browser-session.service';
import type { LoginApiRequest } from '../types/auth-api.types';
import { ApiError } from '../utils/api-error';

let pending = false;

export function useRealLogin() {
  return useMutation({
    mutationKey: ['auth', 'login', 'real'],
    retry: false,
    gcTime: 0,
    mutationFn: async (credentials: LoginApiRequest) => {
      if (env.ENABLE_MOCK_AUTH || pending) {
        throw new ApiError('Sign-in is unavailable or already in progress.', 'CONFLICT', 409);
      }
      pending = true;
      try {
        return await browserSessionService.login({ email: credentials.email.trim(), password: credentials.password });
      } finally {
        pending = false;
      }
    },
  });
}
