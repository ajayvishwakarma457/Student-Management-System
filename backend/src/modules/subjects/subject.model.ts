import { Schema, model } from 'mongoose';

import type { ISubject } from './subject.types.js';

const subjectSchema = new Schema<ISubject>(
  {
    courseId: {
      type: Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      immutable: true,
    },

    subjectCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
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

    credits: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Credits must be an integer',
      },
    },
  },
  {
    timestamps: true,
    collection: 'subjects',
    versionKey: false,
  }
);

// Prevent duplicate subject codes within the same course
subjectSchema.index(
  {
    courseId: 1,
    subjectCode: 1,
  },
  {
    unique: true,
  }
);

export const Subject = model<ISubject>(
  'Subject',
  subjectSchema
);