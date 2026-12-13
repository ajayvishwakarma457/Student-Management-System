export type AcademicStatus = 'ACTIVE' | 'INACTIVE';

export type AcademicKind = 'courses' | 'subjects';

export interface AcademicBase {
  id: string;
  code: string;
  name: string;
  description: string;
  status: AcademicStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Course extends AcademicBase {
  teacherId: string;
}

export interface Subject extends AcademicBase {
  courseId: string;
  credits: number;
}

export type AcademicRecord = Course | Subject;

export type CourseInput = Pick<
  Course,
  'code' | 'name' | 'description' | 'teacherId'
>;

export type SubjectInput = Pick<
  Subject,
  'code' | 'name' | 'description' | 'courseId' | 'credits'
>;

export interface AcademicFormInput {
  code: string;
  name: string;
  description: string;
  parentId: string;
  credits: number;
}

export interface AcademicFilters {
  search: string;
  status: AcademicStatus | 'ALL';
  page: number;
  limit: number;
}

export interface AcademicListResponse {
  items: AcademicRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AcademicOption {
  id: string;
  name: string;
  status: AcademicStatus;
}