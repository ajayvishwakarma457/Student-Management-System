import { Schema, model } from 'mongoose';

import { UserRole } from '../../constants/roles.js';
import type { IUser } from './user.types.js';

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.STUDENT,
      required: true,
    },

    tokenVersion: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      select: false,
      validate: Number.isSafeInteger,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'users',
    versionKey: false,
    toJSON: {
      transform: (_doc, ret) => {
        Reflect.deleteProperty(ret, 'password');
        Reflect.deleteProperty(ret, 'tokenVersion');
        return ret;
      },
    },
  }
);

export const User = model<IUser>('User', userSchema);