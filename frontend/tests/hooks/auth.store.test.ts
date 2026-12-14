
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import type {
  AuthSession,
  AuthUser,
} from '../../src/types/auth.types';

const mocks = vi.hoisted(() => ({
  env: {
    ENABLE_MOCK_AUTH: true,
    IS_DEVELOPMENT: true,
  },
  cancelQueries: vi.fn(),
  clear: vi.fn(),
}));

vi.mock('../../src/config/env', () => ({
  env: mocks.env,
}));

vi.mock('../../src/lib/query-client', () => ({
  queryClient: {
    cancelQueries: mocks.cancelQueries,
    clear: mocks.clear,
  },
}));

import { useAuthStore } from
  '../../src/stores/auth.store';

const NOW = new Date('2026-12-14T10:00:00Z')
  .getTime();

const createSession = (
  role: AuthUser['role'] = 'ADMIN',
  expiresAt = NOW + 60_000
): AuthSession => ({
  user: {
    id: `mock-${role.toLowerCase()}`,
    name: `Demo ${role}`,
    email: `${role.toLowerCase()}@example.com`,
    role,
  },
  expiresAt,
});

const getState = () => useAuthStore.getState();

const expectUnauthenticated = () => {
  expect(getState().user).toBeNull();

  expect(getState().status).toBe(
    'unauthenticated'
  );

  expect(getState().expiresAt).toBeNull();
};

describe('Authentication store', () => {
  beforeEach(async () => {
    vi.stubEnv('DEV', true);

    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    mocks.env.ENABLE_MOCK_AUTH = true;

    mocks.cancelQueries.mockReset();
    mocks.cancelQueries.mockResolvedValue(undefined);

    mocks.clear.mockReset();

    await getState().reset();

    vi.clearAllMocks();
  });

  afterEach(async () => {
    mocks.cancelQueries.mockReset();
    mocks.cancelQueries.mockResolvedValue(undefined);

    await getState().reset();

    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  // 1. Initial state

  it('should have an unauthenticated initial state', () => {
    expectUnauthenticated();

    expect(
      getState().sessionEndReason
    ).toBeNull();
  });

  // 2, 3, 4. Role-based sessions

  it.each([
    'ADMIN',
    'TEACHER',
    'STUDENT',
  ] as const)(
    'should establish a %s session',
    async (role) => {
      const session = createSession(role);

      await getState().setSession(session);

      expect(getState().status).toBe(
        'authenticated'
      );

      expect(getState().user).toEqual(
        session.user
      );

      expect(getState().user?.role).toBe(role);

      expect(
        getState().sessionEndReason
      ).toBeNull();
    }
  );

  // 5. Session expiration timestamp

  it('should store the session expiration timestamp', async () => {
    const session = createSession();

    await getState().setSession(session);

    expect(getState().expiresAt).toBe(
      session.expiresAt
    );
  });

  // 6. Login cache cleanup

  it('should clear query cache during login', async () => {
    await getState().setSession(
      createSession()
    );

    expect(
      mocks.cancelQueries
    ).toHaveBeenCalledTimes(1);

    expect(
      mocks.clear
    ).toHaveBeenCalledTimes(1);

    expect(
      mocks.cancelQueries
        .mock.invocationCallOrder[0]
    ).toBeLessThan(
      mocks.clear.mock.invocationCallOrder[0]
    );
  });

  // 7. Expired session rejection

  it('should reject an expired session', async () => {
    const session = createSession(
      'ADMIN',
      NOW - 1000
    );

    await expect(
      getState().setSession(session)
    ).rejects.toThrow('Session has expired.');

    expectUnauthenticated();
  });

  // 8. Mock authentication disabled

  it('should reject login when mock authentication is disabled', async () => {
    mocks.env.ENABLE_MOCK_AUTH = false;

    await expect(
      getState().setSession(createSession())
    ).rejects.toThrow(
      'Mock authentication is disabled.'
    );

    expectUnauthenticated();

    expect(
      mocks.cancelQueries
    ).not.toHaveBeenCalled();
  });

  // 9. Production restriction

  it('should reject mock login outside development mode', async () => {
    vi.stubEnv('DEV', false);

    await expect(
      getState().setSession(createSession())
    ).rejects.toThrow(
      'Mock authentication is disabled.'
    );

    expectUnauthenticated();
  });

  // 10. Logout

  it('should clear authentication state on logout', async () => {
    await getState().setSession(
      createSession()
    );

    await getState().logout();

    expectUnauthenticated();

    expect(
      getState().sessionEndReason
    ).toBe('logout');
  });

  // 11. Logout cache cleanup

  it('should clear query cache during logout', async () => {
    await getState().setSession(
      createSession()
    );

    vi.clearAllMocks();

    await getState().logout();

    expect(
      mocks.cancelQueries
    ).toHaveBeenCalledTimes(1);

    expect(
      mocks.clear
    ).toHaveBeenCalledTimes(1);
  });

  // 12. Valid session check

  it('should preserve a valid session', async () => {
    const session = createSession();

    await getState().setSession(session);

    vi.setSystemTime(
      session.expiresAt - 1
    );

    await getState().checkSession();

    expect(getState().status).toBe(
      'authenticated'
    );

    expect(getState().user).toEqual(
      session.user
    );
  });

  // 13. Expired session check

  it('should logout when the session expires', async () => {
    const session = createSession();

    await getState().setSession(session);

    vi.clearAllMocks();

    vi.setSystemTime(session.expiresAt);

    await getState().checkSession();

    expectUnauthenticated();

    expect(
      getState().sessionEndReason
    ).toBe('expired');

    expect(
      mocks.clear
    ).toHaveBeenCalledTimes(1);
  });

  // 14. Unauthenticated session check

  it('should do nothing when no session exists', async () => {
    await getState().checkSession();

    expectUnauthenticated();

    expect(
      mocks.cancelQueries
    ).not.toHaveBeenCalled();

    expect(
      mocks.clear
    ).not.toHaveBeenCalled();
  });

  // 15. Role switching

  it('should replace the previous user session', async () => {
    await getState().setSession(
      createSession('ADMIN')
    );

    const teacherSession =
      createSession('TEACHER');

    await getState().setSession(
      teacherSession
    );

    expect(getState().user).toEqual(
      teacherSession.user
    );

    expect(getState().user?.role).toBe(
      'TEACHER'
    );

    expect(getState().status).toBe(
      'authenticated'
    );
  });

  // 16. Reset state

  it('should restore the initial state on reset', async () => {
    await getState().setSession(
      createSession()
    );

    await getState().logout();

    await getState().reset();

    expectUnauthenticated();

    expect(
      getState().sessionEndReason
    ).toBeNull();
  });

  // 17. Login and logout race condition

  it('should prevent pending login from restoring a logged-out session', async () => {
    let resolveCancellation!: () => void;

    mocks.cancelQueries.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveCancellation = resolve;
        })
    );

    const pendingLogin =
      getState().setSession(
        createSession('ADMIN')
      );

    try {
      await getState().logout();
    } finally {
      resolveCancellation();
      await pendingLogin;
    }

    expectUnauthenticated();

    expect(
      getState().sessionEndReason
    ).toBe('logout');
  });

  // 18. Concurrent session replacement

  it('should prevent an older session from replacing a newer session', async () => {
    let resolveCancellation!: () => void;

    mocks.cancelQueries.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveCancellation = resolve;
        })
    );

    const olderSession =
      getState().setSession(
        createSession('ADMIN')
      );

    const newerSession =
      createSession('TEACHER');

    try {
      await getState().setSession(
        newerSession
      );
    } finally {
      resolveCancellation();
      await olderSession;
    }

    expect(getState().user).toEqual(
      newerSession.user
    );

    expect(getState().user?.role).toBe(
      'TEACHER'
    );

    expect(getState().status).toBe(
      'authenticated'
    );
  });
});
