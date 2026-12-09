import type { Types } from 'mongoose';

export enum ResultStatus {
  PASS = 'PASS',
  FAIL = 'FAIL',
}

export enum ResultGrade {
  A_PLUS = 'A+',
  A = 'A',
  B = 'B',
  C = 'C',
  D = 'D',
  F = 'F',
}

export interface IResult {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  examId: Types.ObjectId;
  obtainedMarks: number;
  grade: ResultGrade;
  status: ResultStatus;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}