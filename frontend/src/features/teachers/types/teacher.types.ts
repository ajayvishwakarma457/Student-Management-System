export type TeacherStatus =
  | 'ACTIVE'
  | 'INACTIVE';

export interface Teacher {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  qualification: string;
  specialization: string;
  status: TeacherStatus;
  createdAt: string;
  updatedAt: string;
}

export type CreateTeacherInput = Pick<
  Teacher,
  | 'employeeCode'
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'qualification'
  | 'specialization'
>;

export type UpdateTeacherInput = CreateTeacherInput;

export interface TeacherFilters {
  search: string;
  status: TeacherStatus | 'ALL';
  page: number;
  limit: number;
}

export interface TeacherListResponse {
  items: Teacher[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}