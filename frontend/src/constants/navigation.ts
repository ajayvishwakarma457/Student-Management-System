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
          enabled: true,
        },
        {
          label: 'Students',
          path: '/admin/students',
          icon: Users,
          enabled: true,
        },
        {
          label: 'Teachers',
          path: '/admin/teachers',
          icon: GraduationCap,
          enabled: true,
        },
        {
          label: 'Courses',
          path: '/admin/courses',
          icon: BookOpen,
          enabled: true,
        },
        {
          label: 'Subjects',
          path: '/admin/subjects',
          icon: Library,
          enabled: true,
        },
        {
          label: 'Enrollments',
          path: '/admin/enrollments',
          icon: ClipboardList,
          enabled: true,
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
          enabled: true,
        },
        {
          label: 'Exams',
          path: '/admin/exams',
          icon: FileText,
          enabled: true,
        },
        {
          label: 'Results',
          path: '/admin/results',
          icon: ChartBar,
          enabled: true,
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
          enabled: true,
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
          enabled: true,
        },
        {
          label: 'My Students',
          path: '/teacher/students',
          icon: Users,
          enabled: true,
        },
        {
          label: 'Attendance',
          path: '/teacher/attendance',
          icon: CalendarCheck,
          enabled: true,
        },
        {
          label: 'Exams',
          path: '/teacher/exams',
          icon: FileText,
          enabled: true,
        },
        {
          label: 'Results',
          path: '/teacher/results',
          icon: ChartBar,
          enabled: true,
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
          enabled: true,
        },
        {
          label: 'My Attendance',
          path: '/student/attendance',
          icon: CalendarCheck,
          enabled: true,
        },
        {
          label: 'My Exams',
          path: '/student/exams',
          icon: FileText,
          enabled: true,
        },
        {
          label: 'My Results',
          path: '/student/results',
          icon: ChartBar,
          enabled: true,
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
          enabled: true,
        },
      ],
    },
  ],
};