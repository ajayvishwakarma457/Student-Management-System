export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

let tokens: AuthTokens | null = null;

let sessionRevision = 0;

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

    this.setTokens(newTokens);

    return true;
  },

  clearTokens(): void {
    tokens = null;
    sessionRevision++;
  },
};