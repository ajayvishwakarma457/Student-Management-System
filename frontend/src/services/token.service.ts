export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

// Browser sessions never contain the HttpOnly refresh credential.
export interface BrowserAuthTokens {
  accessToken: string;
}

export type TokenMode = 'legacy' | 'browser';

type StoredTokens =
  | ({ mode: 'legacy' } & AuthTokens)
  | ({ mode: 'browser' } & BrowserAuthTokens);

let tokens: StoredTokens | null = null;
let sessionRevision = 0;
let sessionId = 0;

export const tokenService = {
  setTokens(newTokens: AuthTokens): void {
    if (
      !newTokens.accessToken?.trim() ||
      !newTokens.refreshToken?.trim()
    ) {
      throw new Error('Invalid authentication tokens.');
    }

    tokens = {
      mode: 'legacy',
      accessToken: newTokens.accessToken,
      refreshToken: newTokens.refreshToken,
    };
    sessionRevision++;
    sessionId++;
  },

  getAccessToken(): string | null {
    return tokens?.accessToken ?? null;
  },

  getRefreshToken(): string | null {
    return tokens?.mode === 'legacy' ? tokens.refreshToken : null;
  },

  hasTokens(): boolean {
    return tokens !== null;
  },

  getSessionRevision(): number {
    return sessionRevision;
  },

  getSessionId(): number {
    return sessionId;
  },

  replaceTokens(
    newTokens: AuthTokens,
    expectedRevision: number
  ): boolean {
    if (
      tokens?.mode !== 'legacy' ||
      sessionRevision !== expectedRevision
    ) {
      return false;
    }

    if (
      !newTokens.accessToken?.trim() ||
      !newTokens.refreshToken?.trim()
    ) {
      throw new Error('Invalid authentication tokens.');
    }

    tokens = {
      mode: 'legacy',
      accessToken: newTokens.accessToken,
      refreshToken: newTokens.refreshToken,
    };
    sessionRevision++;

    return true;
  },

  // Stage 2: browser-only state. Existing callers still use setTokens.
  getMode(): TokenMode | null {
    return tokens?.mode ?? null;
  },

  // Establish a new browser session only if the initiating operation is current.
  // Caller must coordinate the cookie-changing request before calling this.
  setBrowserTokens(
    newTokens: BrowserAuthTokens,
    expectedRevision: number
  ): boolean {
    if (sessionRevision !== expectedRevision) {
      return false;
    }

    if (typeof newTokens.accessToken !== 'string' || !newTokens.accessToken.trim()) {
      throw new Error('Invalid browser authentication tokens.');
    }

    tokens = { mode: 'browser', accessToken: newTokens.accessToken };
    sessionRevision++;
    sessionId++;
    return true;
  },

  // Rotate only the access token in the same browser session.
  replaceBrowserTokens(
    newTokens: BrowserAuthTokens,
    expectedRevision: number
  ): boolean {
    if (tokens?.mode !== 'browser' || sessionRevision !== expectedRevision) {
      return false;
    }

    if (typeof newTokens.accessToken !== 'string' || !newTokens.accessToken.trim()) {
      throw new Error('Invalid browser authentication tokens.');
    }

    tokens = { mode: 'browser', accessToken: newTokens.accessToken };
    sessionRevision++;
    return true;
  },

  clearTokens(): void {
    tokens = null;
    sessionRevision++;
    sessionId++;
  },
};