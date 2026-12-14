
import {
  describe,
  it,
  expect,
} from 'vitest';

import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
} from 'axios';

import {
  ApiError,
  normalizeApiError,
} from '../../src/utils/api-error';

function createHttpError(
  status: number,
  message = 'Request failed'
): AxiosError {
  const config = {
    headers: new AxiosHeaders(),
  };

  const response: AxiosResponse = {
    status,
    statusText: message,
    data: {
      success: false,
      message,
    },
    headers: new AxiosHeaders(),
    config,
  };

  return new AxiosError(
    message,
    status >= 500
      ? 'ERR_BAD_RESPONSE'
      : 'ERR_BAD_REQUEST',
    config,
    undefined,
    response
  );
}

describe('ApiError', () => {
  it('should create a custom API error', () => {
    const error = new ApiError(
      'Access denied',
      'FORBIDDEN',
      403
    );

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe('Access denied');
    expect(error.code).toBe('FORBIDDEN');
    expect(error.statusCode).toBe(403);
  });

  it('should preserve an existing ApiError', () => {
    const error = new ApiError(
      'Access denied',
      'FORBIDDEN',
      403
    );

    expect(normalizeApiError(error)).toBe(error);
  });
});

describe('normalizeApiError', () => {
  it.each([
    [400, 'VALIDATION_ERROR'],
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'VALIDATION_ERROR'],
    [429, 'RATE_LIMIT'],
    [500, 'SERVER_ERROR'],
    [503, 'SERVER_ERROR'],
  ])(
    'should normalize HTTP %i to %s',
    (status, expectedCode) => {
      const error = normalizeApiError(
        createHttpError(status)
      );

      expect(error).toBeInstanceOf(ApiError);
      expect(error.code).toBe(expectedCode);
      expect(error.statusCode).toBe(status);
    }
  );

  it('should handle network errors', () => {
    const error = normalizeApiError(
      new AxiosError(
        'Network Error',
        'ERR_NETWORK'
      )
    );

    expect(error.code).toBe('NETWORK_ERROR');
  });

  it('should handle request timeouts', () => {
    const error = normalizeApiError(
      new AxiosError(
        'Request timeout',
        'ECONNABORTED'
      )
    );

    expect(error.code).toBe('TIMEOUT');
  });

  it('should handle cancelled requests', () => {
    const error = normalizeApiError(
      new AxiosError(
        'Request cancelled',
        'ERR_CANCELED'
      )
    );

    expect(error.code).toBe('CANCELLED');
  });

  it('should handle unexpected errors', () => {
    const error = normalizeApiError(
      new Error('Unexpected error')
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('UNKNOWN_ERROR');
  });

  it('should handle unknown input', () => {
    const error = normalizeApiError(null);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('UNKNOWN_ERROR');
  });
});
