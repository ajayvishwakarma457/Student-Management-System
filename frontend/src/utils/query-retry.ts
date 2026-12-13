import { ApiError } from './api-error';

export function shouldRetryQuery(
    failureCount: number,
    error: unknown
): boolean {
    if (failureCount >= 2) {
        return false;
    }

    if (!(error instanceof ApiError)) {
        return false;
    }

    return (
        error.code === 'NETWORK_ERROR' ||
        error.code === 'TIMEOUT' ||
        [502, 503, 504].includes(error.statusCode ?? 0)
    );
}

export function queryRetryDelay(
    attemptIndex: number
): number {
    return Math.min(
        1000 * 2 ** attemptIndex,
        30000
    );
}