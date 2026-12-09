import { Schema, model } from 'mongoose';

import { Gender } from './student-profile.types.js';

import type {
  IAddress,
  IStudentProfile,
} from './student-profile.types.js';

const addressSchema = new Schema<IAddress>(
  {
    street: {
      type: String,
      trim: true,
      maxlength: 200,
    },

    city: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    state: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    country: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    postalCode: {
      type: String,
      trim: true,
      maxlength: 20,
    },
  },
  {
    _id: false,
  }
);

const studentProfileSchema = new Schema<IStudentProfile>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      unique: true,
      immutable: true,
    },

    dateOfBirth: {
      type: Date,
      required: true,
      validate: {
        validator: (value: Date) => value <= new Date(),
        message: 'Date of birth cannot be in the future',
      },
    },

    gender: {
      type: String,
      enum: Object.values(Gender),
    },

    address: {
      type: addressSchema,
      required: false,
    },

    guardianName: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    guardianPhone: {
      type: String,
      trim: true,
      maxlength: 20,
    },

    profileImage: {
      type: String,
      trim: true,
      maxlength: 2048,
    },
  },
  {
    timestamps: true,
    collection: 'student_profiles',
    versionKey: false,
  }
);

export const StudentProfile = model<IStudentProfile>(
  'StudentProfile',
  studentProfileSchema
);