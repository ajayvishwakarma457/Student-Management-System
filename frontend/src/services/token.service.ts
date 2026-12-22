export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

let tokens: AuthTokens | null = null;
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

    tokens = { ...newTokens };
    sessionRevision++;
    sessionId++;
  },

  getAccessToken(): string | null {
    return tokens?.accessToken ?? null;
  },

  getRefreshToken(): string | null {
    return tokens?.refreshToken ?? null;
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
      tokens === null ||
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

    tokens = { ...newTokens };
    sessionRevision++;

    return true;
  },

  clearTokens(): void {
    tokens = null;
    sessionRevision++;
    sessionId++;
  },
};