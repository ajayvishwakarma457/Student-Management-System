import { randomUUID } from 'node:crypto';

import mongoose from 'mongoose';

import { User } from '../users/user.model.js';
import { userRepository } from '../users/user.repository.js';

import { comparePassword, hashPassword } from '../../utils/password.js';

import {
  generateAccessToken,
  newSessionDeadline,
  generateRefreshToken,
  verifyRefreshToken,
  hashRefreshToken,
} from '../../utils/jwt.js';



import { refreshTokenRepository } from './refresh-token.repository.js';

import { ApiError } from '../../utils/api-error.js';

import type {
  LoginInput,
  LoginResponse,
  RefreshInput,
  RefreshResponse,
  LogoutInput,
  ChangePasswordInput,
} from './auth.types.js';

class AuthService {
  async logoutAll(userId: string, expectedVersion: number): Promise<void> {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await userRepository.incrementTokenVersionIfCurrent(
          userId, expectedVersion, session
        );
        if (!updated) {
          throw new ApiError(401, 'Session has been invalidated');
        }
        await refreshTokenRepository.revokeAllByUserId(updated._id, session);
      });
    } finally {
      await session.endSession();
    }
  }

  async changePassword(userId: string, input: ChangePasswordInput, expectedVersion: number): Promise<void> {
    const user = await userRepository.findByIdWithPassword(userId);
    if (!user) throw new ApiError(401, 'User no longer exists');
    if (!user.isActive) throw new ApiError(403, 'Account is inactive');
    if (user.tokenVersion !== expectedVersion) {
      throw new ApiError(401, 'Session has been invalidated');
    }

    if (!(await comparePassword(input.currentPassword, user.password))) {
      throw new ApiError(401, 'Current password is incorrect');
    }
    if (await comparePassword(input.newPassword, user.password)) {
      throw new ApiError(400, 'New password must differ from current password');
    }

    const hashedPassword = await hashPassword(input.newPassword);
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await userRepository.changePasswordIfCurrent(
          userId, user.password, expectedVersion, hashedPassword, session
        );
        if (!updated) {
          throw new ApiError(409, 'Account changed concurrently. Please log in again.');
        }
        await refreshTokenRepository.revokeAllByUserId(updated._id, session);
      });
    } finally {
      await session.endSession();
    }
  }


  async login(input: LoginInput): Promise<LoginResponse> {
    const email = input.email.trim().toLowerCase();

    // 1. Find user
    const user = await User.findOne({ email })
      .select('+password +tokenVersion')
      .exec();

    if (!user) {
      throw new ApiError(401, 'Invalid email or password');
    }

    // 2. Verify password
    const isPasswordValid = await comparePassword(
      input.password,
      user.password
    );

    if (!isPasswordValid) {
      throw new ApiError(401, 'Invalid email or password');
    }

    // 3. Verify account status
    if (!user.isActive) {
      throw new ApiError(403, 'Account is inactive');
    }

    const userId = user._id.toString();

    // 4. Generate tokens
    const sessionExp = newSessionDeadline();
    const accessToken = generateAccessToken(
      userId,
      user.role,
      user.tokenVersion,
      sessionExp
    );

    const refreshToken = generateRefreshToken(userId, user.tokenVersion, sessionExp);

    // 5. Extract refresh token claims
    const payload = verifyRefreshToken(refreshToken);

    // 6. Hash refresh token
    const tokenHash = hashRefreshToken(refreshToken);

    // 7. Create a new session family
    const familyId = randomUUID();

    // 8. Store refresh token session
    await refreshTokenRepository.create({
      userId: user._id,
      tokenHash,
      jti: payload.jti,
      familyId,
      expiresAt: new Date(payload.exp * 1000),
    });

    // 9. Return safe user information and tokens
    return {
      user: {
        id: userId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      accessToken,
      refreshToken,
    };
  }

  
  async refresh(input: RefreshInput): Promise<RefreshResponse> {
  // 1. Verify incoming refresh token
  let payload: ReturnType<typeof verifyRefreshToken>;

  try {
    payload = verifyRefreshToken(input.refreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  // 2. Hash incoming token
  const tokenHash = hashRefreshToken(input.refreshToken);

  // 3. Start MongoDB session
  const session = await mongoose.startSession();

  try {
    const result = await session.withTransaction(async () => {
      // 4. Find stored refresh token
      const storedToken =
        await refreshTokenRepository.findByHash(
          tokenHash,
          session
        );

      if (!storedToken) {
        throw new ApiError(401, 'Invalid refresh token');
      }

      // 5. Verify token identity
      if (
        storedToken.jti !== payload.jti ||
        storedToken.userId.toString() !== payload.sub
      ) {
        throw new ApiError(401, 'Invalid refresh token');
      }

      // 6. Check expiration
      if (storedToken.expiresAt.getTime() <= Date.now()) {
        throw new ApiError(401, 'Refresh token has expired');
      }

      // 7. Detect reuse of a rotated token
      if (storedToken.revokedAt) {
        if (storedToken.replacedByJti) {
          await refreshTokenRepository.revokeFamily(
            storedToken.familyId,
            session
          );

          return {
            status: 'REUSE_DETECTED' as const,
          };
        }

        throw new ApiError(401, 'Refresh token has been revoked');
      }

      // 8. Find user
      const user = await User.findById(storedToken.userId)
        .select('+tokenVersion')
        .session(session)
        .exec();

      if (!user) {
        throw new ApiError(401, 'User no longer exists');
      }

      if (!user.isActive) {
        throw new ApiError(403, 'Account is inactive');
      }

      const userId = user._id.toString();

      if (payload.tokenVersion !== user.tokenVersion) {
        throw new ApiError(401, 'Session has been invalidated');
      }

      // 9. Generate new tokens
      const accessToken = generateAccessToken(
        userId,
        user.role,
        user.tokenVersion,
        payload.sessionExp
      );

      const refreshToken = generateRefreshToken(userId, user.tokenVersion, payload.sessionExp);

      const newPayload = verifyRefreshToken(refreshToken);

      // 10. Revoke old refresh token
      const revokedToken =
        await refreshTokenRepository.revokeToken(
          storedToken.jti,
          newPayload.jti,
          session
        );

      if (!revokedToken) {
        throw new ApiError(
          401,
          'Refresh token is no longer active'
        );
      }

      // 11. Store replacement refresh token
      await refreshTokenRepository.create(
        {
          userId: user._id,
          tokenHash: hashRefreshToken(refreshToken),
          jti: newPayload.jti,
          familyId: storedToken.familyId,
          expiresAt: new Date(newPayload.exp * 1000),
        },
        session
      );

      return {
        status: 'SUCCESS' as const,
        accessToken,
        refreshToken,
      };
    });

    // 12. Handle reuse AFTER transaction commits
    if (result.status === 'REUSE_DETECTED') {
      throw new ApiError(
        401,
        'Invalid refresh token. Please log in again.'
      );
    }

    // 13. Return new tokens
    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  } finally {
    await session.endSession();
  }
  }

  async logout(input: LogoutInput): Promise<void> {
  // 1. Verify refresh token
  let payload: ReturnType<typeof verifyRefreshToken>;

  try {
    payload = verifyRefreshToken(input.refreshToken);
  } catch {
    // Logout is idempotent
    return;
  }

  // 2. Hash refresh token
  const tokenHash = hashRefreshToken(input.refreshToken);

  // 3. Start MongoDB session
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // 4. Find stored refresh token
      const storedToken =
        await refreshTokenRepository.findByHash(
          tokenHash,
          session
        );

      if (!storedToken) {
        return;
      }

      // 5. Verify token identity
      if (
        storedToken.jti !== payload.jti ||
        storedToken.userId.toString() !== payload.sub
      ) {
        return;
      }

      // 6. Revoke the entire session family
      await refreshTokenRepository.revokeFamily(
        storedToken.familyId,
        session
      );
    });
  } finally {
    await session.endSession();
  }
}

}

export const authService = new AuthService();