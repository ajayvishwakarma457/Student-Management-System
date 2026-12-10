import jwt from 'jsonwebtoken';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';

import { env, durationSeconds } from '../config/env.js';
import { ApiError } from './api-error.js';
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
  exp: z.number().int().positive(),
  iat: z.number().int().positive(),
  sessionExp: z.number().int().positive(),
}).refine(p => p.iat <= Math.floor(Date.now() / 1000) && p.exp > p.iat && p.exp <= p.sessionExp && p.sessionExp > Math.floor(Date.now() / 1000));

const refreshTokenSchema = z.object({
  sub: z.string().regex(/^[a-fA-F0-9]{24}$/),
  jti: z.uuid(),
  type: z.literal('refresh'),
  tokenVersion: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  exp: z.number().int().positive(),
  iat: z.number().int().positive(),
  sessionExp: z.number().int().positive(),
}).refine(p => p.iat <= Math.floor(Date.now() / 1000) && p.exp > p.iat && p.exp <= p.sessionExp && p.sessionExp > Math.floor(Date.now() / 1000));

export const newSessionDeadline = (): number =>
  Math.floor(Date.now() / 1000) + env.JWT_SESSION_MAX_AGE_SECONDS;

const boundedLifetime = (duration: string, deadline: number, now: number): number => {
  const seconds = Math.min(durationSeconds(duration), deadline - now);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new ApiError(401, 'Session expired. Please log in again.');
  }
  return seconds;
};

// Generate access token
export const generateAccessToken = (
  userId: string,
  role: UserRole,
  tokenVersion: number,
  sessionExp: number
): string => {
  const iat = Math.floor(Date.now() / 1000);
  const payload: AccessTokenPayload & { iat: number } = {
    iat,
    sub: userId,
    role,
    type: 'access',
    tokenVersion,
    sessionExp,
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: boundedLifetime(env.JWT_EXPIRES_IN, sessionExp, iat),
    issuer: ISSUER,
    audience: AUDIENCE,
  });
};

// Generate refresh token
export const generateRefreshToken = (
  userId: string,
  tokenVersion: number,
  sessionExp: number
): string => {
  const iat = Math.floor(Date.now() / 1000);
  const payload: RefreshTokenPayload & { iat: number } = {
    iat,
    sub: userId,
    jti: randomUUID(),
    type: 'refresh',
    tokenVersion,
    sessionExp,
  };

  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    algorithm: 'HS256',
    expiresIn: boundedLifetime(env.JWT_REFRESH_EXPIRES_IN, sessionExp, iat),
    issuer: ISSUER,
    audience: AUDIENCE,
  });
};

// Verify access token
export const verifyAccessToken = (
  token: string
): AccessTokenPayload => {
  if (token.length > 4096) throw new Error('Token too long');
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
  if (token.length > 4096) throw new Error('Token too long');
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