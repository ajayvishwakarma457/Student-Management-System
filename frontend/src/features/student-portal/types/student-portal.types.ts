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