import type { Role } from '../constants/roles';
import type { AuthTokens, BrowserAuthTokens } from '../services/token.service';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthSession {
  user: AuthUser;
  expiresAt: number;
  tokens?: AuthTokens;
}

export type AuthStatus =
  | 'authenticated'
  | 'unauthenticated';

export type SessionEndReason =
  | 'logout'
  | 'expired'
  | null;

// Browser session types staged separately to preserve existing callers.
export interface BrowserAuthSession {
  user: AuthUser;
  tokens: BrowserAuthTokens;
}

export type BrowserAuthStatus =
  | AuthStatus
  | 'restoring'
  | 'restore-error';
