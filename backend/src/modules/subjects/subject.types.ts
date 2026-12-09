import type { Types } from 'mongoose';

export interface ISubject {
  _id: Types.ObjectId;
  courseId: Types.ObjectId;
  subjectCode: string;
  name: string;
  description?: string;
  credits: number;
  createdAt: Date;
  updatedAt: Date;
}