import { Schema, model } from 'mongoose';

import { EnrollmentStatus } from './enrollment.types.js';
import type { IEnrollment } from './enrollment.types.js';

const enrollmentSchema = new Schema<IEnrollment>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      immutable: true,
    },

    courseId: {
      type: Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      immutable: true,
      index: true,
    },

    enrollmentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },

    status: {
      type: String,
      enum: Object.values(EnrollmentStatus),
      default: EnrollmentStatus.ACTIVE,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'enrollments',
    versionKey: false,
  }
);

// Prevent duplicate student-course enrollments
enrollmentSchema.index(
  {
    studentId: 1,
    courseId: 1,
  },
  {
    unique: true,
  }
);

export const Enrollment = model<IEnrollment>(
  'Enrollment',
  enrollmentSchema
);