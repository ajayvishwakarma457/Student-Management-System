import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    AxiosError,
    type AxiosAdapter,
    type AxiosResponse,
    type InternalAxiosRequestConfig,
} from 'axios';

const { mockEnv, mockLogout, mockRefreshAdapter } =
    vi.hoisted(() => ({
        mockEnv: {
            API_BASE_URL: 'http://localhost:5000/api/v1',
            API_TIMEOUT: 15000,
            ENABLE_MOCK_AUTH: false,
            ENABLE_DEBUG: false,
            IS_DEVELOPMENT: true,
        },

        mockLogout: vi.fn(),
        mockRefreshAdapter: vi.fn(),
    }));

vi.mock('../../src/config/env', () => ({
    env: mockEnv,
}));

vi.mock('../../src/stores/auth.store', () => ({
    useAuthStore: {
        getState: () => ({
            status: 'authenticated',
            logout: mockLogout,
        }),
    },
}));

// Preserve actual Axios behavior.
// Replace only the HTTP transport.

vi.mock('axios', async (importOriginal) => {
    const actual =
        await importOriginal<typeof import('axios')>();

    const originalCreate =
        actual.default.create.bind(actual.default);

    return {
        ...actual,

        default: Object.assign(
            actual.default,
            {
                create: vi.fn(
                    (
                        config?: Parameters<
                            typeof originalCreate
                        >[0]
                    ) =>
                        originalCreate({
                            ...config,
                            adapter: mockRefreshAdapter,
                        })
                ),
            }
        ),
    };
});

import { apiClient } from '../../src/lib/axios';

import {
    tokenService,
} from '../../src/services/token.service';

import {
    tokenRefreshService,
} from '../../src/services/token-refresh.service';

const initialTokens = {
    accessToken: 'initial-access-token',
    refreshToken: 'initial-refresh-token',
};

const rotatedTokens = {
    accessToken: 'rotated-access-token',
    refreshToken: 'rotated-refresh-token',
};

const newSessionTokens = {
    accessToken: 'new-session-access-token',
    refreshToken: 'new-session-refresh-token',
};

const originalAdapter = apiClient.defaults.adapter;

const mockApiAdapter = vi.fn<AxiosAdapter>();

function createDeferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;

    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return { promise, resolve, reject };
}

function createResponse(
    config: InternalAxiosRequestConfig,
    data: unknown
): AxiosResponse {
    return {
        data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
    };
}

function createUnauthorizedError(
    config: InternalAxiosRequestConfig
): AxiosError {
    return new AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        config,
        undefined,
        {
            data: {
                success: false,
                message: 'Unauthorized',
            },
            status: 401,
            statusText: 'Unauthorized',
            headers: {},
            config,
        }
    );
}

function createRefreshResponse(
    config: InternalAxiosRequestConfig
): AxiosResponse {
    return createResponse(config, {
        success: true,
        message: 'Token refreshed successfully',
        data: rotatedTokens,
    });
}

function executeRequests(count: number) {
    return Array.from(
        { length: count },
        (_, index) =>
            apiClient.get(`/students/${index + 1}`)
    );
}

describe('Axios Concurrent Refresh Integration', () => {
    beforeEach(() => {
        mockEnv.ENABLE_MOCK_AUTH = false;

        mockApiAdapter.mockReset();
        mockRefreshAdapter.mockReset();
        mockLogout.mockReset();

        tokenService.clearTokens();
        tokenService.setTokens(initialTokens);

        mockLogout.mockImplementation(async () => {
            tokenService.clearTokens();
        });

        mockApiAdapter.mockImplementation(
            async (config) => {
                const authorization =
                    config.headers.get('Authorization');

                if (
                    authorization ===
                    `Bearer ${initialTokens.accessToken}`
                ) {
                    throw createUnauthorizedError(config);
                }

                return createResponse(config, {
                    success: true,
                    data: {
                        id: config.url,
                    },
                });
            }
        );

        mockRefreshAdapter.mockImplementation(
            async (config: InternalAxiosRequestConfig) =>
                createRefreshResponse(config)
        );

        apiClient.defaults.adapter = mockApiAdapter;
    });

    afterEach(() => {
        apiClient.defaults.adapter = originalAdapter;

        tokenService.clearTokens();

        vi.restoreAllMocks();
    });

    // ==========================================
    // Concurrent unauthorized requests
    // ==========================================

    describe('Concurrent unauthorized requests', () => {
        it.each([2, 5, 10, 25, 50, 100])(
            'should make one refresh call for %s requests',
            async (count) => {
                const results = await Promise.all(
                    executeRequests(count)
                );

                expect(
                    mockRefreshAdapter
                ).toHaveBeenCalledTimes(1);

                expect(
                    mockApiAdapter
                ).toHaveBeenCalledTimes(count * 2);

                expect(results).toHaveLength(count);

                expect(
                    results.every(
                        (response) => response.status === 200
                    )
                ).toBe(true);
            }
        );

        it('should retry every request with the rotated token', async () => {
            const capturedTokens: string[] = [];

            mockApiAdapter.mockImplementation(async (config) => {
                const authorization = String(
                    config.headers.get('Authorization') ?? ''
                );

                // Capture the token value at request execution time.
                capturedTokens.push(authorization);

                if (
                    authorization ===
                    `Bearer ${initialTokens.accessToken}`
                ) {
                    throw createUnauthorizedError(config);
                }

                return createResponse(config, {
                    success: true,
                    data: {
                        id: config.url,
                    },
                });
            });

            await Promise.all(executeRequests(10));

            const originalRequests = capturedTokens.filter(
                (token) =>
                    token === `Bearer ${initialTokens.accessToken}`
            );

            const retriedRequests = capturedTokens.filter(
                (token) =>
                    token === `Bearer ${rotatedTokens.accessToken}`
            );

            expect(originalRequests).toHaveLength(10);

            expect(retriedRequests).toHaveLength(10);

            expect(mockApiAdapter).toHaveBeenCalledTimes(20);

            expect(mockRefreshAdapter).toHaveBeenCalledTimes(1);
        });

        it('should preserve all original request URLs', async () => {
            await Promise.all(executeRequests(10));

            const retriedUrls =
                mockApiAdapter.mock.calls
                    .filter(
                        ([config]) =>
                            config.headers.get('Authorization') ===
                            `Bearer ${rotatedTokens.accessToken}`
                    )
                    .map(([config]) => config.url);

            expect(retriedUrls).toEqual(
                expect.arrayContaining(
                    Array.from(
                        { length: 10 },
                        (_, index) => `/students/${index + 1}`
                    )
                )
            );
        });

        it('should store both rotated tokens', async () => {
            await Promise.all(executeRequests(10));

            expect(tokenService.getAccessToken()).toBe(
                rotatedTokens.accessToken
            );

            expect(tokenService.getRefreshToken()).toBe(
                rotatedTokens.refreshToken
            );
        });

        it('should send the original refresh token to the refresh API', async () => {
            await Promise.all(executeRequests(5));

            const config =
                mockRefreshAdapter.mock.calls[0][0];

            expect(config.url).toBe('/auth/refresh');

            expect(JSON.parse(config.data)).toEqual({
                refreshToken: initialTokens.refreshToken,
            });
        });

        it('should preserve the session ID during concurrent refresh', async () => {
            const sessionId =
                tokenService.getSessionId();

            await Promise.all(executeRequests(10));

            expect(tokenService.getSessionId()).toBe(
                sessionId
            );
        });

        it('should rotate the token revision only once', async () => {
            const revision =
                tokenService.getSessionRevision();

            await Promise.all(executeRequests(100));

            expect(
                tokenService.getSessionRevision()
            ).toBe(revision + 1);
        });
    });

    // ==========================================
    // Delayed unauthorized responses
    // ==========================================

    describe('Delayed unauthorized responses', () => {
        it('should reuse rotated tokens for a delayed 401', async () => {
            const delayedResponse =
                createDeferred<void>();

            const requestStarted =
                createDeferred<void>();

            mockApiAdapter.mockImplementation(
                async (config) => {
                    const authorization =
                        config.headers.get('Authorization');

                    if (
                        authorization ===
                        `Bearer ${initialTokens.accessToken}`
                    ) {
                        if (config.url === '/students/delayed') {
                            requestStarted.resolve(undefined);

                            await delayedResponse.promise;
                        }

                        throw createUnauthorizedError(config);
                    }

                    return createResponse(config, {
                        success: true,
                    });
                }
            );

            const delayedRequest =
                apiClient.get('/students/delayed');

            await requestStarted.promise;

            await apiClient.get('/students/fast');

            delayedResponse.resolve(undefined);

            await expect(delayedRequest).resolves
                .toMatchObject({
                    status: 200,
                });

            expect(
                mockRefreshAdapter
            ).toHaveBeenCalledTimes(1);
        });
    });

    // ==========================================
    // Concurrent refresh failure
    // ==========================================

    describe('Concurrent refresh failure', () => {
        it('should reject all requests when refresh fails', async () => {
            mockRefreshAdapter.mockImplementation(
                async (config: InternalAxiosRequestConfig) => {
                    throw createUnauthorizedError(config);
                }
            );

            const results = await Promise.allSettled(
                executeRequests(10)
            );

            expect(
                results.every(
                    (result) => result.status === 'rejected'
                )
            ).toBe(true);

            expect(
                mockRefreshAdapter
            ).toHaveBeenCalledTimes(1);
        });

        it('should clear authentication tokens after refresh failure', async () => {
            mockRefreshAdapter.mockImplementation(
                async (config: InternalAxiosRequestConfig) => {
                    throw createUnauthorizedError(config);
                }
            );

            await Promise.allSettled(
                executeRequests(10)
            );

            expect(tokenService.hasTokens()).toBe(false);
        });

        it('should trigger logout only once', async () => {
            mockRefreshAdapter.mockImplementation(
                async (config: InternalAxiosRequestConfig) => {
                    throw createUnauthorizedError(config);
                }
            );

            await Promise.allSettled(
                executeRequests(10)
            );

            expect(mockLogout).toHaveBeenCalledTimes(1);

            expect(mockLogout).toHaveBeenCalledWith(
                'expired'
            );
        });

        it('should preserve tokens and avoid logout after concurrent temporary failure', async () => {
            mockRefreshAdapter.mockRejectedValue(new Error('Network failure'));

            const results = await Promise.allSettled(executeRequests(10));

            expect(results.every((result) => result.status === 'rejected')).toBe(true);
            expect(mockRefreshAdapter).toHaveBeenCalledTimes(1);
            expect(tokenService.getAccessToken()).toBe(initialTokens.accessToken);
            expect(tokenService.getRefreshToken()).toBe(initialTokens.refreshToken);
            expect(mockLogout).not.toHaveBeenCalled();
            expect(mockApiAdapter).toHaveBeenCalledTimes(10);
        });

        it('should not retry requests after refresh failure', async () => {
            mockRefreshAdapter.mockRejectedValue(
                new Error('Refresh failed')
            );

            await Promise.allSettled(
                executeRequests(10)
            );

            expect(
                mockApiAdapter
            ).toHaveBeenCalledTimes(10);
        });

        it('should reset the active refresh operation after failure', async () => {
            mockRefreshAdapter.mockRejectedValue(
                new Error('Refresh failed')
            );

            await Promise.allSettled(
                executeRequests(5)
            );

            expect(
                tokenRefreshService.isRefreshing()
            ).toBe(false);
        });
    });

    // ==========================================
    // Session race conditions
    // ==========================================

    describe('Session race conditions', () => {
        it('should not restore tokens after logout during refresh', async () => {
            const deferred =
                createDeferred<void>();

            const refreshStarted =
                createDeferred<void>();

            mockRefreshAdapter.mockImplementation(
                async (config: InternalAxiosRequestConfig) => {
                    refreshStarted.resolve(undefined);

                    await deferred.promise;

                    return createRefreshResponse(config);
                }
            );

            const request =
                apiClient.get('/students');

            const result =
                Promise.allSettled([request]);

            await refreshStarted.promise;

            tokenService.clearTokens();

            deferred.resolve(undefined);

            const [outcome] = await result;

            expect(outcome.status).toBe('rejected');

            expect(tokenService.hasTokens()).toBe(false);

            expect(
                mockApiAdapter
            ).toHaveBeenCalledTimes(1);
        });

        it('should preserve a new login during an old refresh', async () => {
            const deferred =
                createDeferred<void>();

            const refreshStarted =
                createDeferred<void>();

            mockRefreshAdapter.mockImplementation(
                async (config: InternalAxiosRequestConfig) => {
                    refreshStarted.resolve(undefined);

                    await deferred.promise;

                    return createRefreshResponse(config);
                }
            );

            const request =
                apiClient.get('/students');

            const result =
                Promise.allSettled([request]);

            await refreshStarted.promise;

            tokenService.setTokens(newSessionTokens);

            deferred.resolve(undefined);

            const [outcome] = await result;

            expect(outcome.status).toBe('rejected');

            expect(tokenService.getAccessToken()).toBe(
                newSessionTokens.accessToken
            );

            expect(tokenService.getRefreshToken()).toBe(
                newSessionTokens.refreshToken
            );

            expect(mockLogout).not.toHaveBeenCalled();
        });

        it('should not clear a new session when an old refresh fails', async () => {
            const deferred =
                createDeferred<void>();

            const refreshStarted =
                createDeferred<void>();

            mockRefreshAdapter.mockImplementation(
                async () => {
                    refreshStarted.resolve(undefined);

                    await deferred.promise;

                    throw new Error('Old refresh failed');
                }
            );

            const request =
                apiClient.get('/students');

            const result =
                Promise.allSettled([request]);

            await refreshStarted.promise;

            tokenService.setTokens(newSessionTokens);

            deferred.resolve(undefined);

            await result;

            expect(tokenService.getAccessToken()).toBe(
                newSessionTokens.accessToken
            );

            expect(mockLogout).not.toHaveBeenCalled();
        });
    });

    // ==========================================
    // Retry limits
    // ==========================================

    describe('Retry limits', () => {
        it('should not enter an infinite refresh loop', async () => {
            mockApiAdapter.mockImplementation(
                async (config) => {
                    throw createUnauthorizedError(config);
                }
            );

            const results = await Promise.allSettled(
                executeRequests(10)
            );

            expect(
                mockRefreshAdapter
            ).toHaveBeenCalledTimes(1);

            expect(
                mockApiAdapter
            ).toHaveBeenCalledTimes(20);

            expect(
                results.every(
                    (result) => result.status === 'rejected'
                )
            ).toBe(true);
        });
    });

    // ==========================================
    // Mock mode
    // ==========================================

    describe('Mock mode protection', () => {
        it('should block all concurrent live requests in mock mode', async () => {
            mockEnv.ENABLE_MOCK_AUTH = true;

            const results = await Promise.allSettled(
                executeRequests(10)
            );

            expect(
                results.every(
                    (result) => result.status === 'rejected'
                )
            ).toBe(true);

            expect(
                mockApiAdapter
            ).not.toHaveBeenCalled();

            expect(
                mockRefreshAdapter
            ).not.toHaveBeenCalled();
        });
    });
});