export type Grade =
  | 'A+'
  | 'A'
  | 'B+'
  | 'B'
  | 'C'
  | 'D'
  | 'F';

export type ResultStatus = 'PASS' | 'FAIL';

export interface ResultCalculation {
  percentage: number;
  grade: Grade;
  status: ResultStatus;
}

export interface Result extends ResultCalculation {
  id: string;
  studentId: string;
  examId: string;
  enrollmentId: string;
  marksObtained: number;
  totalMarks: number;
  passingMarks: number;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResultInput {
  studentId: string;
  marksObtained: number;
  remarks: string;
}

export interface BulkResultInput {
  examId: string;
  records: ResultInput[];
}

export interface ResultRow {
  studentId: string;
  studentName: string;
  rollNumber: string;
  result: Result | null;
}

export interface ResultOptions {
  exams: {
    id: string;
    name: string;
    totalMarks: number;
    passingMarks: number;
  }[];

  students: {
    id: string;
    name: string;
  }[];
}

export interface ReportCardItem extends Result {
  examName: string;
  subjectName: string;
  examDate: string;
}

export interface StudentReportCard {
  studentId: string;
  studentName: string;
  rollNumber: string;
  items: ReportCardItem[];
  totalMarks: number;
  marksObtained: number;
  percentage: number | null;
  passedExams: number;
  failedExams: number;
  status: ResultStatus | 'PENDING';
}