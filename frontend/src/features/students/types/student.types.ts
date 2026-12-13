export type StudentStatus =
  | 'ACTIVE'
  | 'INACTIVE';

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  rollNumber: string;
  status: StudentStatus;
  createdAt: string;
  updatedAt: string;
}

export type CreateStudentInput = Pick<
  Student,
  'firstName' | 'lastName' | 'email' | 'rollNumber'
>;

export type UpdateStudentInput = CreateStudentInput;

export interface StudentFilters {
  search: string;
  status: StudentStatus | 'ALL';
  page: number;
  limit: number;
}

export interface StudentListResponse {
  items: Student[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}