import type { Role } from '../constants/roles';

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
}

export type AuthStatus =
  | 'authenticated'
  | 'unauthenticated';

export type SessionEndReason =
  | 'logout'
  | 'expired'
  | null;