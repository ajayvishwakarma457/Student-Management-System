import type { Role } from '../constants/roles';
import type { AuthTokens } from '../services/token.service';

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