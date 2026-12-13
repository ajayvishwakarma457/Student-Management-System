import { ROLES } from '../constants/roles';

import type { AuthUser } from '../types/auth.types';

export const MOCK_PASSWORD = 'Demo@123';

export const MOCK_USERS: readonly AuthUser[] = [
  {
    id: 'mock-admin-001',
    name: 'Demo Administrator',
    email: 'admin@example.com',
    role: ROLES.ADMIN,
  },

  {
    id: 'mock-teacher-001',
    name: 'Demo Teacher',
    email: 'teacher@example.com',
    role: ROLES.TEACHER,
  },

  {
    id: 'mock-student-001',
    name: 'Demo Student',
    email: 'student@example.com',
    role: ROLES.STUDENT,
  },
];