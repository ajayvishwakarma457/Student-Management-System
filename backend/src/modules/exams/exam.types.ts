import type { Types } from 'mongoose';

export interface IExam {
  _id: Types.ObjectId;
  subjectId: Types.ObjectId;
  name: string;
  examDate: Date;
  totalMarks: number;
  passingMarks: number;
  createdAt: Date;
  updatedAt: Date;
}