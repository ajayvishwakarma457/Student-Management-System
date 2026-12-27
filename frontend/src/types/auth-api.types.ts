import type { AuthUser } from './auth.types';
import type { AuthTokens } from '../services/token.service';

// ==========================================
// Common API response
// ==========================================

export interface AuthApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// ==========================================
// Login API
// ==========================================

export interface LoginApiRequest {
  email: string;
  password: string;
}

export interface LoginApiData extends AuthTokens {
  user: AuthUser;
}

export type LoginApiResponse =
  AuthApiResponse<LoginApiData>;

// ==========================================
// Refresh token API
// ==========================================

export interface RefreshTokenApiRequest {
  refreshToken: string;
}

export type RefreshTokenApiData = AuthTokens;

export type RefreshTokenApiResponse =
  AuthApiResponse<RefreshTokenApiData>;

// ==========================================
// Current user API
// ==========================================

export type CurrentUserApiData = AuthUser;

export type CurrentUserApiResponse =
  AuthApiResponse<CurrentUserApiData>;

// ==========================================
// Logout API
// ==========================================

export interface LogoutApiRequest {
  refreshToken: string;
}

export interface LogoutApiResponse {
  success: boolean;
  message: string;
}

// ==========================================
// Change password API
// ==========================================

export interface ChangePasswordApiRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordApiResponse {
  success: boolean;
  message: string;
}

// ==========================================
// Logout all sessions API
// ==========================================

export interface LogoutAllApiResponse {
  success: boolean;
  message: string;
}

// ==========================================
// Browser authentication API (staged migration)
// Refresh credentials live in an HttpOnly cookie.
// Legacy types remain until all callers migrate.
// ==========================================

export interface BrowserAccessTokenApiData {
  accessToken: string;
}

export interface BrowserLoginApiData extends BrowserAccessTokenApiData {
  user: AuthUser;
}

export type BrowserLoginApiResponse =
  AuthApiResponse<BrowserLoginApiData>;

export type BrowserRefreshTokenApiResponse =
  AuthApiResponse<BrowserAccessTokenApiData>;
