import { Schema, model } from 'mongoose';

import { CourseStatus } from './course.types.js';
import type { ICourse } from './course.types.js';

const courseSchema = new Schema<ICourse>(
  {
    courseCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
    },

    teacherId: {
      type: Schema.Types.ObjectId,
      ref: 'Teacher',
      required: true,
      index: true,
    },

    durationInMonths: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Course duration must be an integer',
      },
    },

    status: {
      type: String,
      enum: Object.values(CourseStatus),
      default: CourseStatus.ACTIVE,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'courses',
    versionKey: false,
  }
);

export const Course = model<ICourse>(
  'Course',
  courseSchema
);