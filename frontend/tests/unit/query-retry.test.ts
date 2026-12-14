
import {
  describe,
  it,
  expect,
} from 'vitest';

import { ApiError } from
  '../../src/utils/api-error';

import { shouldRetryQuery } from
  '../../src/utils/query-retry';

describe('shouldRetryQuery', () => {
  it('should retry network errors', () => {
    const error = new ApiError(
      'Network error',
      'NETWORK_ERROR'
    );

    expect(shouldRetryQuery(0, error)).toBe(true);
  });

  it('should retry timeout errors', () => {
    const error = new ApiError(
      'Request timeout',
      'TIMEOUT'
    );

    expect(shouldRetryQuery(0, error)).toBe(true);
  });

  it.each([502, 503, 504])(
    'should retry HTTP %i errors',
    (status) => {
      const error = new ApiError(
        'Temporary server error',
        'SERVER_ERROR',
        status
      );

      expect(
        shouldRetryQuery(0, error)
      ).toBe(true);
    }
  );

  it.each([
    [400, 'VALIDATION_ERROR'],
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'VALIDATION_ERROR'],
    [429, 'RATE_LIMIT'],
    [500, 'SERVER_ERROR'],
  ] as const)(
    'should not retry HTTP %i errors',
    (status, code) => {
      const error = new ApiError(
        'Request failed',
        code,
        status
      );

      expect(
        shouldRetryQuery(0, error)
      ).toBe(false);
    }
  );

  it('should not retry cancelled requests', () => {
    const error = new ApiError(
      'Request cancelled',
      'CANCELLED'
    );

    expect(
      shouldRetryQuery(0, error)
    ).toBe(false);
  });

  it('should not retry unknown errors', () => {
    expect(
      shouldRetryQuery(
        0,
        new Error('Unexpected error')
      )
    ).toBe(false);
  });

  it('should allow the second retry', () => {
    const error = new ApiError(
      'Network error',
      'NETWORK_ERROR'
    );

    expect(
      shouldRetryQuery(1, error)
    ).toBe(true);
  });

  it('should stop after two retries', () => {
    const error = new ApiError(
      'Network error',
      'NETWORK_ERROR'
    );

    expect(
      shouldRetryQuery(2, error)
    ).toBe(false);
  });

  it('should reject excessive retry attempts', () => {
    const error = new ApiError(
      'Network error',
      'NETWORK_ERROR'
    );

    expect(
      shouldRetryQuery(5, error)
    ).toBe(false);
  });
});
