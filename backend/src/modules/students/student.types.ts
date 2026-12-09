import type { Types } from 'mongoose';

export enum StudentStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export interface IStudent {
  _id: Types.ObjectId;
  userId?: Types.ObjectId;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  admissionDate: Date;
  status: StudentStatus;
  createdAt: Date;
  updatedAt: Date;
}