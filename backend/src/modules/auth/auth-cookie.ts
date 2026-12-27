import type {
  Request,
  Response,
  CookieOptions,
} from 'express';

import { env } from '../../config/env.js';
import { ApiError } from '../../utils/api-error.js';
import { verifyRefreshToken } from '../../utils/jwt.js';

const isProduction = env.NODE_ENV === 'production';

export const REFRESH_COOKIE_NAME = isProduction
  ? '__Host-sms-refresh'
  : 'sms-refresh';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict',
  path: '/',
};

// Set refresh token cookie
export function setRefreshCookie(
  res: Response,
  refreshToken: string
): void {
  const payload = verifyRefreshToken(refreshToken);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...cookieOptions,
    expires: new Date(payload.exp * 1000),
  });
}

// Read refresh token cookie
export function getRefreshCookie(
  req: Request
): string {
  const token: unknown =
    req.cookies?.[REFRESH_COOKIE_NAME];

  if (
    typeof token !== 'string' ||
    !token.trim() ||
    token.length > 4096
  ) {
    throw new ApiError(
      401,
      'Authentication required'
    );
  }

  return token;
}

// Clear refresh token cookie
export function clearRefreshCookie(
  res: Response
): void {
  res.clearCookie(
    REFRESH_COOKIE_NAME,
    cookieOptions
  );
}