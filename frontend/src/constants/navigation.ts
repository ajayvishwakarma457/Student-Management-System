import {
  LayoutDashboard,
  Users,
  UserCog,
  GraduationCap,
  BookOpen,
  Library,
  ClipboardList,
  CalendarCheck,
  FileText,
  ChartBar,
  ShieldCheck,
  User,
  type LucideIcon,
} from 'lucide-react';

import { ROLES, type Role } from './roles';

export interface NavigationItem {
  label: string;
  path: string;
  icon: LucideIcon;
  enabled: boolean;
}

export interface NavigationGroup {
  title: string;
  items: NavigationItem[];
}

export const NAVIGATION: Record<
  Role,
  NavigationGroup[]
> = {
  [ROLES.ADMIN]: [
    {
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          path: '/admin/dashboard',
          icon: LayoutDashboard,
          enabled: true,
        },
      ],
    },
    {
      title: 'Management',
      items: [
        {
          label: 'Users',
          path: '/admin/users',
          icon: UserCog,
          enabled: false,
        },
        {
          label: 'Students',
          path: '/admin/students',
          icon: Users,
          enabled: false,
        },
        {
          label: 'Teachers',
          path: '/admin/teachers',
          icon: GraduationCap,
          enabled: false,
        },
        {
          label: 'Courses',
          path: '/admin/courses',
          icon: BookOpen,
          enabled: false,
        },
        {
          label: 'Subjects',
          path: '/admin/subjects',
          icon: Library,
          enabled: false,
        },
        {
          label: 'Enrollments',
          path: '/admin/enrollments',
          icon: ClipboardList,
          enabled: false,
        },
      ],
    },
    {
      title: 'Academics',
      items: [
        {
          label: 'Attendance',
          path: '/admin/attendance',
          icon: CalendarCheck,
          enabled: false,
        },
        {
          label: 'Exams',
          path: '/admin/exams',
          icon: FileText,
          enabled: false,
        },
        {
          label: 'Results',
          path: '/admin/results',
          icon: ChartBar,
          enabled: false,
        },
      ],
    },
    {
      title: 'Security',
      items: [
        {
          label: 'Audit Logs',
          path: '/admin/audit-logs',
          icon: ShieldCheck,
          enabled: false,
        },
      ],
    },
  ],

  [ROLES.TEACHER]: [
    {
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          path: '/teacher/dashboard',
          icon: LayoutDashboard,
          enabled: true,
        },
      ],
    },
    {
      title: 'Academics',
      items: [
        {
          label: 'My Courses',
          path: '/teacher/courses',
          icon: BookOpen,
          enabled: false,
        },
        {
          label: 'Students',
          path: '/teacher/students',
          icon: Users,
          enabled: false,
        },
        {
          label: 'Attendance',
          path: '/teacher/attendance',
          icon: CalendarCheck,
          enabled: false,
        },
        {
          label: 'Exams',
          path: '/teacher/exams',
          icon: FileText,
          enabled: false,
        },
        {
          label: 'Results',
          path: '/teacher/results',
          icon: ChartBar,
          enabled: false,
        },
      ],
    },
  ],

  [ROLES.STUDENT]: [
    {
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          path: '/student/dashboard',
          icon: LayoutDashboard,
          enabled: true,
        },
      ],
    },
    {
      title: 'Academics',
      items: [
        {
          label: 'My Courses',
          path: '/student/courses',
          icon: BookOpen,
          enabled: false,
        },
        {
          label: 'My Attendance',
          path: '/student/attendance',
          icon: CalendarCheck,
          enabled: false,
        },
        {
          label: 'My Exams',
          path: '/student/exams',
          icon: FileText,
          enabled: false,
        },
        {
          label: 'My Results',
          path: '/student/results',
          icon: ChartBar,
          enabled: false,
        },
      ],
    },
    {
      title: 'Account',
      items: [
        {
          label: 'My Profile',
          path: '/student/profile',
          icon: User,
          enabled: false,
        },
      ],
    },
  ],
};