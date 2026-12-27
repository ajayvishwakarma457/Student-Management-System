export interface DashboardSummary {
  totalStudents: number;
  totalTeachers: number;
  totalCourses: number;
  totalSubjects: number;
  activeEnrollments: number;
  attendanceRate: number | null;
}

export interface MonthlyEnrollment {
  month: string;
  enrollments: number;
}

export interface StudentDistribution {
  name: string;
  value: number;
}

export interface AttendanceOverview {
  present: number;
  absent: number;
  late: number;
}

export interface ExamPerformance {
  subject: string;
  passed: number;
  failed: number;
}

export interface RecentStudent {
  id: string;
  name: string;
  course: string;
  status: 'ACTIVE' | 'INACTIVE';
  registeredAt: string;
}

export interface UpcomingExam {
  id: string;
  name: string;
  subject: string;
  date: string;
}

export interface RecentActivity {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  type: 'STUDENT' | 'COURSE' | 'EXAM' | 'ENROLLMENT';
}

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