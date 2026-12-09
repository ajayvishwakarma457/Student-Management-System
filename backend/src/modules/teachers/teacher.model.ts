import { Schema, model } from 'mongoose';

import { TeacherStatus } from './teacher.types.js';
import type { ITeacher } from './teacher.types.js';

const teacherSchema = new Schema<ITeacher>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },

    teacherCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },

    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 50,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 20,
    },

    qualification: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    specialization: {
      type: String,
      trim: true,
      maxlength: 200,
    },

    status: {
      type: String,
      enum: Object.values(TeacherStatus),
      default: TeacherStatus.ACTIVE,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'teachers',
    versionKey: false,
  }
);

// Optional One-to-One relationship with User
teacherSchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      userId: { $type: 'objectId' },
    },
  }
);

export const Teacher = model<ITeacher>(
  'Teacher',
  teacherSchema
);