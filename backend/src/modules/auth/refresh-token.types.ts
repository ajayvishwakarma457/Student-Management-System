import type { Types } from 'mongoose';

export interface IRefreshToken {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  jti: string;
  familyId: string;
  expiresAt: Date;
  revokedAt?: Date;
  replacedByJti?: string;
  createdAt: Date;
  updatedAt: Date;
}