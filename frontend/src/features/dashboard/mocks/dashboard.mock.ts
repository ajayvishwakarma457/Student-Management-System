import type {
  AdminDashboardData,
} from '../types/dashboard.types';

export const dashboardMock: AdminDashboardData = {
  summary: {
    totalStudents: 1250,
    totalTeachers: 48,
    totalCourses: 24,
    totalSubjects: 86,
    activeEnrollments: 1180,
    attendanceRate: 96,
  },

  monthlyEnrollments: [
    { month: 'Jan', enrollments: 40 },
    { month: 'Feb', enrollments: 55 },
    { month: 'Mar', enrollments: 48 },
    { month: 'Apr', enrollments: 70 },
    { month: 'May', enrollments: 85 },
    { month: 'Jun', enrollments: 75 },
    { month: 'Jul', enrollments: 110 },
    { month: 'Aug', enrollments: 150 },
    { month: 'Sep', enrollments: 120 },
    { month: 'Oct', enrollments: 135 },
    { month: 'Nov', enrollments: 145 },
    { month: 'Dec', enrollments: 117 },
  ],

  studentDistribution: [
    { name: 'Computer Science', value: 500 },
    { name: 'Information Technology', value: 375 },
    { name: 'Electronics', value: 250 },
    { name: 'Mechanical', value: 125 },
  ],

  attendance: {
    present: 940,
    absent: 40,
    late: 20,
  },

  examPerformance: [
    { subject: 'Mathematics', passed: 85, failed: 15 },
    { subject: 'Physics', passed: 78, failed: 22 },
    { subject: 'Chemistry', passed: 90, failed: 10 },
    { subject: 'English', passed: 94, failed: 6 },
    { subject: 'Programming', passed: 88, failed: 12 },
  ],

  recentStudents: [
    {
      id: 'ST001',
      name: 'Rahul Sharma',
      course: 'Computer Science',
      status: 'ACTIVE',
      registeredAt: '2026-12-12',
    },
    {
      id: 'ST002',
      name: 'Priya Patel',
      course: 'Information Technology',
      status: 'ACTIVE',
      registeredAt: '2026-12-11',
    },
    {
      id: 'ST003',
      name: 'Amit Verma',
      course: 'Electronics',
      status: 'ACTIVE',
      registeredAt: '2026-12-10',
    },
    {
      id: 'ST004',
      name: 'Sneha Gupta',
      course: 'Mechanical',
      status: 'INACTIVE',
      registeredAt: '2026-12-09',
    },
  ],

  upcomingExams: [
    {
      id: 'EX001',
      name: 'Semester Examination',
      subject: 'Mathematics',
      date: '2026-12-18',
    },
    {
      id: 'EX002',
      name: 'Internal Assessment',
      subject: 'Programming',
      date: '2026-12-20',
    },
    {
      id: 'EX003',
      name: 'Practical Examination',
      subject: 'Physics',
      date: '2026-12-22',
    },
  ],

  recentActivities: [
    {
      id: 'ACT001',
      title: 'New student registered',
      description: 'Rahul Sharma joined Computer Science.',
      createdAt: '2026-12-12T10:30:00+05:30',
      type: 'STUDENT',
    },
    {
      id: 'ACT002',
      title: 'Course created',
      description: 'Advanced Programming course added.',
      createdAt: '2026-12-12T09:15:00+05:30',
      type: 'COURSE',
    },
    {
      id: 'ACT003',
      title: 'Exam scheduled',
      description: 'Mathematics examination scheduled.',
      createdAt: '2026-12-11T14:00:00+05:30',
      type: 'EXAM',
    },
    {
      id: 'ACT004',
      title: 'Enrollment completed',
      description: 'New course enrollment confirmed.',
      createdAt: '2026-12-11T11:00:00+05:30',
      type: 'ENROLLMENT',
    },
  ],
};