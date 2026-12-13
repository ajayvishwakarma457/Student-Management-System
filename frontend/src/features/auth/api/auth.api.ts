import { env } from '../../../config/env';

import {
  AUTH_CONFIG,
} from '../../../constants/auth';

import { ApiError } from '../../../utils/api-error';

import type {
  LoginCredentials,
  AuthSession,
} from '../../../types/auth.types';

export const authApi = {
  async login(
    credentials: LoginCredentials
  ): Promise<AuthSession> {
    if (
      !import.meta.env.DEV ||
      !env.ENABLE_MOCK_AUTH
    ) {
      throw new ApiError(
        'Authentication is unavailable.',
        'FORBIDDEN',
        403
      );
    }

    const {
      MOCK_USERS,
      MOCK_PASSWORD,
    } = await import('../../../mocks/auth.mock');

    const user = MOCK_USERS.find(
      (item) =>
        item.email ===
        credentials.email.trim().toLowerCase()
    );

    if (
      !user ||
      credentials.password !== MOCK_PASSWORD
    ) {
      throw new ApiError(
        'Invalid email or password.',
        'UNAUTHORIZED',
        401
      );
    }

    return {
      user: { ...user },

      expiresAt:
        Date.now() +
        AUTH_CONFIG.MOCK_SESSION_DURATION,
    };
  },
};