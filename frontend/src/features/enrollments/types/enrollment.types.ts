export type EnrollmentStatus =
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED';

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  enrollmentDate: string;
  status: EnrollmentStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnrollmentDetails extends Enrollment {
  studentName: string;
  courseName: string;
  rollNumber: string;
  courseCode: string;
}

export type CreateEnrollmentInput = Pick<
  Enrollment,
  | 'studentId'
  | 'courseId'
  | 'enrollmentDate'
  | 'notes'
>;

export type UpdateEnrollmentInput = Pick<
  Enrollment,
  'enrollmentDate' | 'notes'
>;

export interface EnrollmentFilters {
  search: string;
  studentId: string;
  courseId: string;
  status: EnrollmentStatus | 'ALL';
  page: number;
  limit: number;
}

export interface EnrollmentListResponse {
  items: EnrollmentDetails[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface EnrollmentOption {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface EnrollmentOptions {
  students: EnrollmentOption[];
  courses: EnrollmentOption[];
}