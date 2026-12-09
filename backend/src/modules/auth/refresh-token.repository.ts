import type { ClientSession, Types } from 'mongoose';

import { RefreshToken } from './refresh-token.model.js';

import type {
  IRefreshToken,
} from './refresh-token.types.js';

type CreateRefreshTokenInput = Pick<
  IRefreshToken,
  'userId' | 'tokenHash' | 'jti' | 'familyId' | 'expiresAt'
>;

class RefreshTokenRepository {
  // 1. Store a new refresh token
  async create(
    input: CreateRefreshTokenInput,
    session?: ClientSession
  ) {
    const token = new RefreshToken(input);

    return token.save({ session });
  }

  // 2. Find refresh token by its hash
  async findByHash(
    tokenHash: string,
    session?: ClientSession
  ) {
    return RefreshToken.findOne({ tokenHash })
      .session(session ?? null)
      .exec();
  }

  // 3. Atomically revoke an active token
  async revokeToken(
    jti: string,
    replacedByJti?: string,
    session?: ClientSession
  ) {
    const now = new Date();

    return RefreshToken.findOneAndUpdate(
      {
        jti,
        revokedAt: { $exists: false },
        expiresAt: { $gt: now },
      },
      {
        $set: {
          revokedAt: now,
          ...(replacedByJti ? { replacedByJti } : {}),
        },
      },
      {
        new: true,
        session,
      }
    ).exec();
  }

  // 4. Revoke all tokens belonging to a session
  async revokeFamily(
    familyId: string,
    session?: ClientSession
  ) {
    return RefreshToken.updateMany(
      {
        familyId,
        revokedAt: { $exists: false },
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
      { session }
    ).exec();
  }

  // 5. Revoke all refresh tokens belonging to a user
  async revokeAllByUserId(
    userId: Types.ObjectId,
    session?: ClientSession
  ) {
    return RefreshToken.updateMany(
      {
        userId,
        revokedAt: { $exists: false },
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
      { session }
    ).exec();
  }

  // 6. Find active sessions belonging to a user
  async findActiveSessions(userId: Types.ObjectId) {
    return RefreshToken.find({
      userId,
      revokedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }
}

export const refreshTokenRepository =
  new RefreshTokenRepository();