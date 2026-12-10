import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';

import { env } from '../config/env.js';
import { UserRole } from '../constants/roles.js';

import type {
  AccessTokenPayload,
  RefreshTokenPayload,
} from '../modules/auth/auth.types.js';

const ISSUER = 'student-management-system';
const AUDIENCE = 'student-management-api';

const accessTokenSchema = z.object({
  sub: z.string().regex(/^[a-fA-F0-9]{24}$/),
  role: z.enum(UserRole),
  type: z.literal('access'),
  tokenVersion: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  exp: z.number().int(),
  iat: z.number().int(),
});

const refreshTokenSchema = z.object({
  sub: z.string().regex(/^[a-fA-F0-9]{24}$/),
  jti: z.uuid(),
  type: z.literal('refresh'),
  tokenVersion: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  exp: z.number().int(),
  iat: z.number().int(),
});

// Generate access token
export const generateAccessToken = (
  userId: string,
  role: UserRole,
  tokenVersion: number
): string => {
  const payload: AccessTokenPayload = {
    sub: userId,
    role,
    type: 'access',
    tokenVersion,
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: ISSUER,
    audience: AUDIENCE,
  });
};

// Generate refresh token
export const generateRefreshToken = (
  userId: string,
  tokenVersion: number
): string => {
  const payload: RefreshTokenPayload = {
    sub: userId,
    jti: randomUUID(),
    type: 'refresh',
    tokenVersion,
  };

  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    algorithm: 'HS256',
    expiresIn:
      env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: ISSUER,
    audience: AUDIENCE,
  });
};

// Verify access token
export const verifyAccessToken = (
  token: string
): AccessTokenPayload => {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
  });

  return accessTokenSchema.parse(decoded);
};

// Verify refresh token
export const verifyRefreshToken = (
  token: string
): RefreshTokenPayload & { exp: number; iat: number } => {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
  });

  return refreshTokenSchema.parse(decoded);
};

export const hashRefreshToken = (token: string): string => {
  return createHash('sha256')
    .update(token)
    .digest('hex');
};