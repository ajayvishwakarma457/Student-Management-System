import type { StudentStatus } from '../students/student.types.js';

// Dashboard summary statistics
export interface DashboardSummary {
  totalStudents: number;
  totalTeachers: number;
  totalCourses: number;
  totalSubjects: number;
  activeEnrollments: number;
  attendanceRate: number | null;
}

// Monthly enrollment chart
export interface MonthlyEnrollment {
  month: string;
  enrollments: number;
}

// Course-wise student distribution
export interface StudentDistribution {
  name: string;
  value: number;
}

// Attendance chart
export interface AttendanceOverview {
  present: number;
  absent: number;
  late: number;
}

// Subject-wise exam performance
export interface ExamPerformance {
  subject: string;
  passed: number;
  failed: number;
}

// Recently registered students
export interface RecentStudent {
  id: string;
  name: string;
  course: string;
  status: StudentStatus;
  registeredAt: string;
}

// Upcoming examinations
export interface UpcomingExam {
  id: string;
  name: string;
  subject: string;
  date: string;
}

// Supported dashboard activity types
export type DashboardActivityType =
  | 'STUDENT'
  | 'COURSE'
  | 'EXAM'
  | 'ENROLLMENT';

// Recent academic activities
export interface RecentActivity {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  type: DashboardActivityType;
}

// Complete Admin Dashboard API response
export interface AdminDashboardData {
  summary: DashboardSummary;
  monthlyEnrollments: MonthlyEnrollment[];
  studentDistribution: StudentDistribution[];
  attendance: AttendanceOverview;
  examPerformance: ExamPerformance[];
  recentStudents: RecentStudent[];
  upcomingExams: UpcomingExam[];
  recentActivities: RecentActivity[];
}