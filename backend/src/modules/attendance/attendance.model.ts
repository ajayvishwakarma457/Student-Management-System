import { Schema, model } from 'mongoose';

import { AttendanceStatus } from './attendance.types.js';
import type { IAttendance } from './attendance.types.js';

const attendanceSchema = new Schema<IAttendance>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      immutable: true,
    },

    subjectId: {
      type: Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      immutable: true,
    },

    date: {
      type: Date,
      required: true,
      immutable: true,

      // Normalize to UTC midnight
      set: (value: Date | string) => {
        const date = new Date(value);
        date.setUTCHours(0, 0, 0, 0);
        return date;
      },
    },

    status: {
      type: String,
      enum: Object.values(AttendanceStatus),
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
    collection: 'attendance',
    versionKey: false,
  }
);

// Prevent duplicate daily attendance
attendanceSchema.index(
  {
    studentId: 1,
    subjectId: 1,
    date: 1,
  },
  {
    unique: true,
  }
);

// Efficient subject-wise attendance queries
attendanceSchema.index({
  subjectId: 1,
  date: 1,
});

// Efficient student-wise attendance history
attendanceSchema.index({
  studentId: 1,
  date: -1,
});

export const Attendance = model<IAttendance>(
  'Attendance',
  attendanceSchema
);