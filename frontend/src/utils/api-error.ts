import axios from 'axios';

import type {
  ApiErrorCode,
  ApiErrorResponse,
  ApiValidationError,
} from '../types/api.types';

export class ApiError extends Error {
  readonly statusCode: number | null;
  readonly code: ApiErrorCode;
  readonly errors: ApiValidationError[];

  constructor(
    message: string,
    code: ApiErrorCode,
    statusCode: number | null = null,
    errors: ApiValidationError[] = []
  ) {
    super(message);

    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return new ApiError(
      'An unexpected error occurred.',
      'UNKNOWN_ERROR'
    );
  }

  if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
    return new ApiError(
      'Request cancelled.',
      'CANCELLED'
    );
  }

  if (
    error.code === 'ECONNABORTED' ||
    error.code === 'ETIMEDOUT'
  ) {
    return new ApiError(
      'Request timed out. Please try again.',
      'TIMEOUT'
    );
  }

  if (!error.response) {
    return new ApiError(
      'Unable to connect to the server.',
      'NETWORK_ERROR'
    );
  }

  const status = error.response.status;
  const response = error.response.data;

  const message =
    typeof response?.message === 'string'
      ? response.message
      : undefined;

  const errors = Array.isArray(response?.errors)
    ? response.errors.filter(
        (item) =>
          item &&
          typeof item.field === 'string' &&
          typeof item.message === 'string'
      )
    : [];

  switch (status) {
    case 400:
    case 422:
      return new ApiError(
        message ?? 'Invalid request.',
        'VALIDATION_ERROR',
        status,
        errors
      );

    case 401:
      return new ApiError(
        'Authentication required.',
        'UNAUTHORIZED',
        status
      );

    case 403:
      return new ApiError(
        'You do not have permission.',
        'FORBIDDEN',
        status
      );

    case 404:
      return new ApiError(
        'Requested resource not found.',
        'NOT_FOUND',
        status
      );

    case 409:
      return new ApiError(
        message ?? 'Resource conflict.',
        'CONFLICT',
        status
      );

    case 429:
      return new ApiError(
        'Too many requests. Please try again later.',
        'RATE_LIMIT',
        status
      );

    default:
      if (status >= 500) {
        return new ApiError(
          'Server error. Please try again later.',
          'SERVER_ERROR',
          status
        );
      }

      return new ApiError(
        'Request failed.',
        'UNKNOWN_ERROR',
        status
      );
  }
}