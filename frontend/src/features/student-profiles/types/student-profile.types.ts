export type Gender =
  | 'MALE'
  | 'FEMALE'
  | 'OTHER'
  | 'UNDISCLOSED';

export interface StudentProfile {
  id: string;
  studentId: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  createdAt: string;
  updatedAt: string;
}

export type StudentProfileInput = Omit<
  StudentProfile,
  'id' | 'studentId' | 'createdAt' | 'updatedAt'
>;