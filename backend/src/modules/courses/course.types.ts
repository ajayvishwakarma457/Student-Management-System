import type { Types } from 'mongoose';

export enum CourseStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export interface ICourse {
  _id: Types.ObjectId;
  courseCode: string;
  name: string;
  description?: string;
  teacherId: Types.ObjectId;
  durationInMonths: number;
  status: CourseStatus;
  createdAt: Date;
  updatedAt: Date;
}