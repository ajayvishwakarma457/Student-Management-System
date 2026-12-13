export type TeacherResource =
  | 'courses'
  | 'students'
  | 'attendance'
  | 'exams'
  | 'results';

export interface TeacherResourceRow {
  id: string;
  name: string;
  course: string;
  description: string;
  status: string;
}

export interface TeacherDashboard {
  teacherId: string;
  teacherName: string;

  statistics: {
    totalCourses: number;
    totalSubjects: number;
    totalStudents: number;
    totalExams: number;
    scheduledExams: number;
    totalResults: number;
    attendancePercentage: number | null;
    passPercentage: number | null;
  };

  courses: TeacherResourceRow[];
  upcomingExams: TeacherResourceRow[];
}