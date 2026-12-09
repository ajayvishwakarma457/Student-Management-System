import type { Types } from 'mongoose';

export enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  LATE = 'LATE',
}

export interface IAttendance {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  subjectId: Types.ObjectId;
  date: Date;
  status: AttendanceStatus;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}