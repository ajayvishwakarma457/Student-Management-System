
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


export type StudentAttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE';

export interface StudentAttendanceStudent {
  _id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface StudentAttendanceTeacher {
  _id: string;
  teacherCode: string;
  firstName: string;
  lastName: string;
}

export interface StudentAttendanceCourse {
  _id: string;
  courseCode: string;
  name: string;
  teacherId: StudentAttendanceTeacher | null;
  status: AcademicStatus;
}

export interface StudentAttendanceSubject {
  _id: string;
  subjectCode: string;
  name: string;
  courseId: StudentAttendanceCourse | null;
  credits: number;
}

export interface StudentAttendanceRecord {
  _id: string;
  studentId: StudentAttendanceStudent | null;
  subjectId: StudentAttendanceSubject | null;
  date: string;
  status: StudentAttendanceStatus;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentAttendancePagination
  extends PaginationMeta {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface StudentAttendanceData {
  attendance: StudentAttendanceRecord[];
  pagination: StudentAttendancePagination;
}

export type StudentAttendanceResponse =
  ApiResponse<StudentAttendanceData>;

export interface StudentAttendanceQueryParams {
  page?: number;
  limit?: number;
  subjectId?: string;
  status?: StudentAttendanceStatus;
  fromDate?: string;
  toDate?: string;
  sortBy?: 'date' | 'status' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}


export interface StudentExam {
  _id: string;
  subjectId: string;
  name: string;
  examDate: string;
  totalMarks: number;
  passingMarks: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentExamPagination extends PaginationMeta {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface StudentExamsData {
  exams: StudentExam[];
  pagination: StudentExamPagination;
}

export type StudentExamsResponse =
  ApiResponse<StudentExamsData>;

export interface StudentExamsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  subjectId?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?:
    | 'name'
    | 'examDate'
    | 'totalMarks'
    | 'passingMarks'
    | 'createdAt'
    | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}


// ============================================
// Student Results
// ============================================

export type StudentResultGrade =
  | 'A+'
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'F';

export type StudentResultStatus = 'PASS' | 'FAIL';

export interface StudentResultStudent {
  _id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface StudentResultTeacher {
  _id: string;
  teacherCode: string;
  firstName: string;
  lastName: string;
}

export interface StudentResultCourse {
  _id: string;
  courseCode: string;
  name: string;
  teacherId: StudentResultTeacher | null;
}

export interface StudentResultSubject {
  _id: string;
  subjectCode: string;
  name: string;
  credits: number;
  courseId: StudentResultCourse | null;
}

export interface StudentResultExam {
  _id: string;
  name: string;
  examDate: string;
  totalMarks: number;
  passingMarks: number;
  subjectId: StudentResultSubject | null;
}

export interface StudentResult {
  _id: string;
  studentId: StudentResultStudent | null;
  examId: StudentResultExam | null;
  obtainedMarks: number;
  grade: StudentResultGrade;
  status: StudentResultStatus;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentResultPagination
  extends PaginationMeta {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface StudentResultsData {
  results: StudentResult[];
  pagination: StudentResultPagination;
}

export type StudentResultsResponse =
  ApiResponse<StudentResultsData>;

export interface StudentResultsQueryParams {
  page?: number;
  limit?: number;
  examId?: string;
  grade?: StudentResultGrade;
  status?: StudentResultStatus;
  sortBy?:
    | 'obtainedMarks'
    | 'grade'
    | 'status'
    | 'createdAt'
    | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}


// ============================================
// Student Report Card
// ============================================

export interface StudentReportCardStudent {
  _id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface StudentReportCardExam {
  _id: string;
  name: string;
  examDate: string;
  totalMarks: number;
  passingMarks: number;
}

export interface StudentReportCardSubject {
  _id: string;
  subjectCode: string;
  name: string;
  credits: number;
  courseId: string;
}

export interface StudentReportCardRecord {
  _id: string;
  studentId: string;
  examId: string;
  obtainedMarks: number;
  grade: StudentResultGrade;
  status: StudentResultStatus;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
  exam: StudentReportCardExam;
  subject: StudentReportCardSubject;
}

export interface StudentReportCardSummary {
  totalSubjects: number;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number | null;
  passed: number;
  failed: number;
  totalExams: number;
}

export interface StudentReportCardData {
  student: StudentReportCardStudent;

  reportCard: {
    studentId: string;
    results: StudentReportCardRecord[];
    summary: StudentReportCardSummary;
  };
}

export type StudentReportCardResponse =
  ApiResponse<StudentReportCardData>;

export interface StudentReportCardQueryParams {
  courseId?: string;
  subjectId?: string;
}


// ============================================
// Student Profile — Real Backend API
// ============================================

export type StudentPortalStatus =
  | 'ACTIVE'
  | 'INACTIVE';

export type StudentPortalGender =
  | 'MALE'
  | 'FEMALE'
  | 'OTHER';

// Basic Student Profile

export interface StudentBasicProfile {
  _id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  admissionDate: string;
  status: StudentPortalStatus;
  createdAt: string;
  updatedAt: string;
}

export type StudentBasicProfileResponse =
  ApiResponse<StudentBasicProfile>;

// Student Address

export interface StudentProfileAddress {
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

// Detailed Student Profile

export interface StudentDetailedProfile {
  _id: string;
  studentId: string;
  dateOfBirth: string;
  gender?: StudentPortalGender;
  address?: StudentProfileAddress;
  guardianName?: string;
  guardianPhone?: string;
  profileImage?: string;
  createdAt: string;
  updatedAt: string;
}

export type StudentDetailedProfileResponse =
  ApiResponse<StudentDetailedProfile>;