import type { IStudent } from '../students/student.types.js';
import type { IStudentProfile } from '../student-profiles/student-profile.types.js';

export type StudentPortalProfile = Pick<IStudent,
  '_id' | 'studentCode' | 'firstName' | 'lastName' | 'email' | 'phone' |
  'admissionDate' | 'status' | 'createdAt' | 'updatedAt'>;

export type StudentPortalDetailedProfile = Pick<IStudentProfile,
  '_id' | 'studentId' | 'dateOfBirth' | 'gender' | 'address' |
  'guardianName' | 'guardianPhone' | 'profileImage' | 'createdAt' | 'updatedAt'>;
