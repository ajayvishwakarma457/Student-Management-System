import { Schema, model } from 'mongoose';

import {
  ResultStatus,
  ResultGrade,
} from './result.types.js';

import type { IResult } from './result.types.js';

const resultSchema = new Schema<IResult>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      immutable: true,
    },

    examId: {
      type: Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
      immutable: true,
      index: true,
    },

    obtainedMarks: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Obtained marks must be an integer',
      },
    },

    grade: {
      type: String,
      enum: Object.values(ResultGrade),
      required: true,
    },

    status: {
      type: String,
      enum: Object.values(ResultStatus),
      required: true,
    },

    remarks: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    collection: 'results',
    versionKey: false,
  }
);

// Prevent duplicate results for the same student and exam
resultSchema.index(
  {
    studentId: 1,
    examId: 1,
  },
  {
    unique: true,
  }
);

export const Result = model<IResult>(
  'Result',
  resultSchema
);