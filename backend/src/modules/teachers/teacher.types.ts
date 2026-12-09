import type { Types } from 'mongoose';

export enum TeacherStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export interface ITeacher {
  _id: Types.ObjectId;
  userId?: Types.ObjectId;
  teacherCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  qualification: string;
  specialization?: string;
  status: TeacherStatus;
  createdAt: Date;
  updatedAt: Date;
}