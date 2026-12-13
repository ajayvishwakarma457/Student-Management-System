
import axios from 'axios';

import { env } from '../config/env';
import { ApiError, normalizeApiError } from '../utils/api-error';

export const apiClient = axios.create({
  baseURL: env.API_BASE_URL,

  timeout: env.API_TIMEOUT,

  allowAbsoluteUrls: false,

  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  withCredentials: false,
});

// Request interceptor
apiClient.interceptors.request.use(
  (config) => {
    // Real JWT authentication will be added
    // after backend Step 12 is implemented.

    // Block live API requests in mock mode.
    if (env.ENABLE_MOCK_AUTH) {
      throw new ApiError(
        'Live API requests are disabled in mock mode.',
        'FORBIDDEN',
        403
      );
    }

    if (env.ENABLE_DEBUG) {
      console.debug(
        '[API Request]',
        config.method?.toUpperCase()
      );
    }

    return config;
  },

  (error: unknown) => {
    return Promise.reject(normalizeApiError(error));
  }
);

// Response interceptor
apiClient.interceptors.response.use(
  (response) => {
    if (env.ENABLE_DEBUG) {
      console.debug(
        '[API Response]',
        response.status
      );
    }

    return response;
  },

  (error: unknown) => {
    const normalizedError = normalizeApiError(error);

    if (env.ENABLE_DEBUG) {
      console.error('[API Error]', {
        code: normalizedError.code,
        statusCode: normalizedError.statusCode,
      });
    }

    return Promise.reject(normalizedError);
  }
);
