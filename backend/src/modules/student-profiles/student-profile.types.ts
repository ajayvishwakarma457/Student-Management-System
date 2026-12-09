import type { Types } from 'mongoose';

export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  OTHER = 'OTHER',
}

export interface IAddress {
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

export interface IStudentProfile {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  dateOfBirth: Date;
  gender?: Gender;
  address?: IAddress;
  guardianName?: string;
  guardianPhone?: string;
  profileImage?: string;
  createdAt: Date;
  updatedAt: Date;
}