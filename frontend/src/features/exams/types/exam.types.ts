export type ExamType =
  | 'MIDTERM'
  | 'FINAL'
  | 'UNIT_TEST'
  | 'PRACTICAL';

export type ExamStatus =
  | 'SCHEDULED'
  | 'ONGOING'
  | 'COMPLETED'
  | 'CANCELLED';

export interface Exam {
  id: string;
  name: string;
  courseId: string;
  subjectId: string;
  type: ExamType;
  examDate: string;
  startTime: string;
  duration: number;
  totalMarks: number;
  passingMarks: number;
  description: string;
  status: ExamStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ExamDetails extends Exam {
  courseName: string;
  subjectName: string;
}

export type ExamInput = Omit<
  Exam,
  'id' | 'status' | 'createdAt' | 'updatedAt'
>;

export interface ExamFilters {
  search: string;
  courseId: string;
  subjectId: string;
  status: ExamStatus | 'ALL';
  page: number;
  limit: number;
}

export interface ExamListResponse {
  items: ExamDetails[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ExamOptions {
  courses: {
    id: string;
    name: string;
  }[];

  subjects: {
    id: string;
    name: string;
    courseId: string;
  }[];
}