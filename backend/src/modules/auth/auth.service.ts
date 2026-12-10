import { randomUUID } from 'node:crypto';

import mongoose from 'mongoose';
import { auditLogService } from '../audit-logs/audit-log.service.js';
import type { AuditEventInput } from '../audit-logs/audit-log.types.js';
import { AuditAction } from '../../constants/audit-events.js';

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
  async logoutAll(userId: string, expectedVersion: number, requestId: string | null = null): Promise<void> {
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
        await auditLogService.record({ actorId: userId, actorRole: updated.role, action: AuditAction.LOGOUT_ALL_DEVICES, resourceType: 'USER', resourceId: userId, outcome: 'SUCCESS', severity: 'INFO', requestId }, session);
      });
    } finally {
      await session.endSession();
    }
  }

  async changePassword(userId: string, input: ChangePasswordInput, expectedVersion: number, requestId: string | null = null): Promise<void> {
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
        await auditLogService.record({ actorId: userId, actorRole: updated.role, action: AuditAction.PASSWORD_CHANGED, resourceType: 'USER', resourceId: userId, outcome: 'SUCCESS', severity: 'INFO', requestId }, session);
      });
    } finally {
      await session.endSession();
    }
  }


  async login(input: LoginInput, requestId: string | null = null): Promise<LoginResponse> {
    const email = input.email.trim().toLowerCase();

    // 1. Find user
    const user = await User.findOne({ email })
      .select('+password +tokenVersion')
      .exec();

    if (!user) {
      await auditLogService.recordBestEffort({ action: AuditAction.LOGIN_FAILED, resourceType: 'AUTH', outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'INVALID_CREDENTIALS', requestId });
      throw new ApiError(401, 'Invalid email or password');
    }

    // 2. Verify password
    const isPasswordValid = await comparePassword(
      input.password,
      user.password
    );

    if (!isPasswordValid) {
      await auditLogService.recordBestEffort({ action: AuditAction.LOGIN_FAILED, resourceType: 'AUTH', outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'INVALID_CREDENTIALS', requestId });
      throw new ApiError(401, 'Invalid email or password');
    }

    // 3. Verify account status
    if (!user.isActive) {
      await auditLogService.recordBestEffort({ action: AuditAction.LOGIN_FAILED, resourceType: 'AUTH', outcome: 'FAILURE', severity: 'WARNING', reasonCode: 'INACTIVE_ACCOUNT', requestId });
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

    await auditLogService.recordBestEffort({ actorId: userId, actorRole: user.role, action: AuditAction.LOGIN_SUCCESS, resourceType: 'AUTH', outcome: 'SUCCESS', severity: 'INFO', requestId });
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

  
  async refresh(input: RefreshInput, requestId: string | null = null): Promise<RefreshResponse> {
    let reuseDetected = false;
    try {
      return await this.rotateRefresh(input, requestId, () => { reuseDetected = true; });
    } catch (error) {
      if (!reuseDetected && error instanceof ApiError && [401, 403].includes(error.statusCode)) {
        await auditLogService.recordBestEffort({ action: AuditAction.TOKEN_REFRESH_FAILED, resourceType: 'AUTH', outcome: 'FAILURE', severity: 'WARNING', reasonCode: error.statusCode === 403 ? 'INACTIVE_ACCOUNT' : 'INVALID_TOKEN', requestId });
      }
      throw error;
    }
  }

  private async rotateRefresh(input: RefreshInput, requestId: string | null, markReuse: () => void): Promise<RefreshResponse> {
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
        actorId: userId,
        actorRole: user.role,
        accessToken,
        refreshToken,
      };
    });

    // 12. Handle reuse AFTER transaction commits
    if (result.status === 'REUSE_DETECTED') {
      markReuse();
      await auditLogService.recordBestEffort({ action: AuditAction.TOKEN_REUSE_DETECTED, resourceType: 'SESSION', outcome: 'FAILURE', severity: 'CRITICAL', reasonCode: 'TOKEN_REUSE', requestId });
      throw new ApiError(
        401,
        'Invalid refresh token. Please log in again.'
      );
    }

    await auditLogService.recordBestEffort({ actorId: result.actorId, actorRole: result.actorRole, action: AuditAction.TOKEN_REFRESH_SUCCESS, resourceType: 'SESSION', outcome: 'SUCCESS', severity: 'INFO', requestId });
    // 13. Return new tokens
    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  } finally {
    await session.endSession();
  }
  }

  async logout(input: LogoutInput, requestId: string | null = null): Promise<void> {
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
    const event = await session.withTransaction(async (): Promise<AuditEventInput | undefined> => {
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
      return { action: AuditAction.LOGOUT_SUCCESS, resourceType: 'USER', outcome: 'SUCCESS', severity: 'INFO', requestId, resourceId: storedToken.userId.toString() };
    });
    if (event) await auditLogService.recordBestEffort(event);
  } finally {
    await session.endSession();
  }
}

}

export const authService = new AuthService();