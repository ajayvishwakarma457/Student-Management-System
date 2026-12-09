import { Schema, model } from 'mongoose';

import type {
  IRefreshToken,
} from './refresh-token.types.js';

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    jti: {
      type: String,
      required: true,
      unique: true,
    },

    familyId: {
      type: String,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    revokedAt: {
      type: Date,
    },

    replacedByJti: {
      type: String,
    },
  },
  {
    timestamps: true,
    collection: 'refresh_tokens',
    versionKey: false,
  }
);

// Find sessions belonging to a user
refreshTokenSchema.index({
  userId: 1,
  revokedAt: 1,
});

// Find related tokens for reuse detection
refreshTokenSchema.index({
  familyId: 1,
});

// Automatically remove expired tokens
refreshTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

export const RefreshToken = model<IRefreshToken>(
  'RefreshToken',
  refreshTokenSchema
);