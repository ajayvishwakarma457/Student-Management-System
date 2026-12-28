
import type {
  ApiResponse,
  PaginationMeta,
} from '../../../types/api.types';

import type {
  AcademicStatus,
} from '../../academic/types/academic.types';


export type StudentResource =
  | 'courses'
  | 'attendance'
  | 'exams'
  | 'results';

export interface StudentResourceRow {
  id: string;
  name: string;
  description: string;
  details: string;
  status: string;
}

export interface StudentPortalProfile {
  id: string;
  name: string;
  rollNumber: string;
  email: string;
  status: string;
}

export interface StudentDashboard {
  studentId: string;
  studentName: string;

  statistics: {
    totalCourses: number;
    totalSubjects: number;
    totalAttendance: number;
    attendancePercentage: number | null;
    upcomingExams: number;
    totalResults: number;
    passedExams: number;
    failedExams: number;
    overallPercentage: number | null;
  };

  courses: StudentResourceRow[];
  exams: StudentResourceRow[];

  performance: {
    name: string;
    percentage: number;
  }[];
}


export interface StudentCourse {
  _id: string;
  courseCode: string;
  name: string;
  description?: string;
  teacherId: string;
  durationInMonths: number;
  status: AcademicStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StudentCoursePagination
  extends PaginationMeta {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface StudentCoursesData {
  courses: StudentCourse[];
  pagination: StudentCoursePagination;
}

export type StudentCoursesResponse =
  ApiResponse<StudentCoursesData>;

export interface StudentCoursesQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: AcademicStatus;

  sortBy?:
    | 'name'
    | 'courseCode'
    | 'durationInMonths'
    | 'createdAt';

  sortOrder?: 'asc' | 'desc';
}