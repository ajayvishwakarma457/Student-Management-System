import { beforeEach, describe, expect, it } from 'vitest';

import {
  tokenService,
  type AuthTokens,
} from '../../src/services/token.service';

const initialTokens: AuthTokens = {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
};

const rotatedTokens: AuthTokens = {
  accessToken: 'rotated-access-token',
  refreshToken: 'rotated-refresh-token',
};

describe('Token Management Service', () => {
  beforeEach(() => {
    tokenService.clearTokens();
  });

  describe('Initial state', () => {
    it('should initially have no access token', () => {
      expect(tokenService.getAccessToken()).toBeNull();
    });

    it('should initially have no refresh token', () => {
      expect(tokenService.getRefreshToken()).toBeNull();
    });

    it('should report no authentication tokens', () => {
      expect(tokenService.hasTokens()).toBe(false);
    });
  });

  describe('Token storage', () => {
    it('should store the access token', () => {
      tokenService.setTokens(initialTokens);

      expect(tokenService.getAccessToken()).toBe(
        initialTokens.accessToken
      );
    });

    it('should store the refresh token', () => {
      tokenService.setTokens(initialTokens);

      expect(tokenService.getRefreshToken()).toBe(
        initialTokens.refreshToken
      );
    });

    it('should report available tokens', () => {
      tokenService.setTokens(initialTokens);

      expect(tokenService.hasTokens()).toBe(true);
    });

    it('should store a defensive copy of tokens', () => {
      const tokens = { ...initialTokens };

      tokenService.setTokens(tokens);

      tokens.accessToken = 'modified-token';

      expect(tokenService.getAccessToken()).toBe(
        initialTokens.accessToken
      );
    });

    it('should reject an empty access token', () => {
      expect(() =>
        tokenService.setTokens({
          accessToken: '',
          refreshToken: 'valid-refresh-token',
        })
      ).toThrow('Invalid authentication tokens.');
    });

    it('should reject an empty refresh token', () => {
      expect(() =>
        tokenService.setTokens({
          accessToken: 'valid-access-token',
          refreshToken: '',
        })
      ).toThrow('Invalid authentication tokens.');
    });

    it('should reject whitespace-only tokens', () => {
      expect(() =>
        tokenService.setTokens({
          accessToken: '   ',
          refreshToken: '   ',
        })
      ).toThrow('Invalid authentication tokens.');
    });
  });

  describe('Session tracking', () => {
    it('should increment revision when setting tokens', () => {
      const revision = tokenService.getSessionRevision();

      tokenService.setTokens(initialTokens);

      expect(tokenService.getSessionRevision()).toBe(
        revision + 1
      );
    });

    it('should increment session ID on new login', () => {
      const sessionId = tokenService.getSessionId();

      tokenService.setTokens(initialTokens);

      expect(tokenService.getSessionId()).toBe(
        sessionId + 1
      );
    });

    it('should replace tokens on a new login', () => {
      tokenService.setTokens(initialTokens);
      tokenService.setTokens(rotatedTokens);

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );

      expect(tokenService.getRefreshToken()).toBe(
        rotatedTokens.refreshToken
      );
    });
  });

  describe('Token rotation', () => {
    it('should replace tokens with a valid revision', () => {
      tokenService.setTokens(initialTokens);

      const revision = tokenService.getSessionRevision();

      const result = tokenService.replaceTokens(
        rotatedTokens,
        revision
      );

      expect(result).toBe(true);

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );

      expect(tokenService.getRefreshToken()).toBe(
        rotatedTokens.refreshToken
      );
    });

    it('should increment revision after rotation', () => {
      tokenService.setTokens(initialTokens);

      const revision = tokenService.getSessionRevision();

      tokenService.replaceTokens(rotatedTokens, revision);

      expect(tokenService.getSessionRevision()).toBe(
        revision + 1
      );
    });

    it('should preserve session ID during rotation', () => {
      tokenService.setTokens(initialTokens);

      const sessionId = tokenService.getSessionId();
      const revision = tokenService.getSessionRevision();

      tokenService.replaceTokens(rotatedTokens, revision);

      expect(tokenService.getSessionId()).toBe(sessionId);
    });

    it('should reject token rotation with a stale revision', () => {
      tokenService.setTokens(initialTokens);

      const staleRevision =
        tokenService.getSessionRevision() - 1;

      const result = tokenService.replaceTokens(
        rotatedTokens,
        staleRevision
      );

      expect(result).toBe(false);

      expect(tokenService.getAccessToken()).toBe(
        initialTokens.accessToken
      );
    });

    it('should reject rotation without an active session', () => {
      const revision = tokenService.getSessionRevision();

      expect(
        tokenService.replaceTokens(rotatedTokens, revision)
      ).toBe(false);
    });

    it('should reject invalid rotated tokens', () => {
      tokenService.setTokens(initialTokens);

      const revision = tokenService.getSessionRevision();

      expect(() =>
        tokenService.replaceTokens(
          {
            accessToken: '',
            refreshToken: '',
          },
          revision
        )
      ).toThrow('Invalid authentication tokens.');

      expect(tokenService.getAccessToken()).toBe(
        initialTokens.accessToken
      );

      expect(tokenService.getSessionRevision()).toBe(
        revision
      );
    });
  });

  describe('Logout and token cleanup', () => {
    it('should clear the access token', () => {
      tokenService.setTokens(initialTokens);
      tokenService.clearTokens();

      expect(tokenService.getAccessToken()).toBeNull();
    });

    it('should clear the refresh token', () => {
      tokenService.setTokens(initialTokens);
      tokenService.clearTokens();

      expect(tokenService.getRefreshToken()).toBeNull();
    });

    it('should report no tokens after logout', () => {
      tokenService.setTokens(initialTokens);
      tokenService.clearTokens();

      expect(tokenService.hasTokens()).toBe(false);
    });

    it('should increment revision on logout', () => {
      tokenService.setTokens(initialTokens);

      const revision = tokenService.getSessionRevision();

      tokenService.clearTokens();

      expect(tokenService.getSessionRevision()).toBe(
        revision + 1
      );
    });

    it('should increment session ID on logout', () => {
      tokenService.setTokens(initialTokens);

      const sessionId = tokenService.getSessionId();

      tokenService.clearTokens();

      expect(tokenService.getSessionId()).toBe(
        sessionId + 1
      );
    });
  });

  describe('Race condition protection', () => {
    it('should prevent stale refresh after logout', () => {
      tokenService.setTokens(initialTokens);

      const revision = tokenService.getSessionRevision();

      tokenService.clearTokens();

      const result = tokenService.replaceTokens(
        rotatedTokens,
        revision
      );

      expect(result).toBe(false);
      expect(tokenService.hasTokens()).toBe(false);
    });

    it('should prevent stale refresh after a new login', () => {
      tokenService.setTokens(initialTokens);

      const oldRevision = tokenService.getSessionRevision();

      const newSessionTokens: AuthTokens = {
        accessToken: 'new-session-access-token',
        refreshToken: 'new-session-refresh-token',
      };

      tokenService.setTokens(newSessionTokens);

      const result = tokenService.replaceTokens(
        rotatedTokens,
        oldRevision
      );

      expect(result).toBe(false);

      expect(tokenService.getAccessToken()).toBe(
        newSessionTokens.accessToken
      );

      expect(tokenService.getRefreshToken()).toBe(
        newSessionTokens.refreshToken
      );
    });

    it('should prevent duplicate rotation using an old revision', () => {
      tokenService.setTokens(initialTokens);

      const revision = tokenService.getSessionRevision();

      expect(
        tokenService.replaceTokens(rotatedTokens, revision)
      ).toBe(true);

      expect(
        tokenService.replaceTokens(initialTokens, revision)
      ).toBe(false);

      expect(tokenService.getAccessToken()).toBe(
        rotatedTokens.accessToken
      );
    });
  });
});