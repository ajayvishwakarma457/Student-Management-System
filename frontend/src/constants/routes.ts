import { ROLES, type Role } from './roles';

export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  UNAUTHORIZED: '/403',

  ADMIN: {
    ROOT: '/admin',
    DASHBOARD: '/admin/dashboard',
    USERS: '/admin/users',
    STUDENTS: '/admin/students',
    TEACHERS: '/admin/teachers',
    COURSES: '/admin/courses',
    SUBJECTS: '/admin/subjects',
    ENROLLMENTS: '/admin/enrollments',
    ATTENDANCE: '/admin/attendance',
    EXAMS: '/admin/exams',
    RESULTS: '/admin/results',
    AUDIT_LOGS: '/admin/audit-logs',
  },

  TEACHER: {
    ROOT: '/teacher',
    DASHBOARD: '/teacher/dashboard',
    COURSES: '/teacher/courses',
    STUDENTS: '/teacher/students',
    ATTENDANCE: '/teacher/attendance',
    EXAMS: '/teacher/exams',
    RESULTS: '/teacher/results',
  },

  STUDENT: {
    ROOT: '/student',
    DASHBOARD: '/student/dashboard',
    COURSES: '/student/courses',
    ATTENDANCE: '/student/attendance',
    EXAMS: '/student/exams',
    RESULTS: '/student/results',
    PROFILE: '/student/profile',
  },
} as const;

export const ROLE_HOME: Record<Role, string> = {
  [ROLES.ADMIN]: ROUTES.ADMIN.DASHBOARD,
  [ROLES.TEACHER]: ROUTES.TEACHER.DASHBOARD,
  [ROLES.STUDENT]: ROUTES.STUDENT.DASHBOARD,
};