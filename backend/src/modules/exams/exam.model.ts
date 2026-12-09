import { Schema, model } from 'mongoose';

import type { IExam } from './exam.types.js';

const examSchema = new Schema<IExam>(
  {
    subjectId: {
      type: Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      immutable: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },

    examDate: {
      type: Date,
      required: true,
    },

    totalMarks: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Total marks must be an integer',
      },
    },

    passingMarks: {
      type: Number,
      required: true,
      min: 1,
      validate: [
        {
          validator: Number.isInteger,
          message: 'Passing marks must be an integer',
        },
        {
          validator: function (
            this: IExam,
            value: number
          ): boolean {
            return value <= this.totalMarks;
          },
          message: 'Passing marks cannot exceed total marks',
        },
      ],
    },
  },
  {
    timestamps: true,
    collection: 'exams',
    versionKey: false,
  }
);

// Efficient subject-wise examination queries
examSchema.index({
  subjectId: 1,
  examDate: -1,
});

export const Exam = model<IExam>(
  'Exam',
  examSchema
);