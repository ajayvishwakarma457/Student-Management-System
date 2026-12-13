import type { User } from '../types/user.types';

export const usersMock: User[] = [
  {
    id: 'mock-admin',
    name: 'Demo Administrator',
    email: 'admin@example.com',
    role: 'ADMIN',
    isActive: true,
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 'USR002',
    name: 'Rahul Sharma',
    email: 'rahul@example.com',
    role: 'TEACHER',
    isActive: true,
    createdAt: '2026-12-02T09:00:00Z',
    updatedAt: '2026-12-02T09:00:00Z',
  },
  {
    id: 'USR003',
    name: 'Priya Patel',
    email: 'priya@example.com',
    role: 'STUDENT',
    isActive: true,
    createdAt: '2026-12-03T09:00:00Z',
    updatedAt: '2026-12-03T09:00:00Z',
  },
  {
    id: 'USR004',
    name: 'Amit Verma',
    email: 'amit@example.com',
    role: 'STUDENT',
    isActive: false,
    createdAt: '2026-12-04T09:00:00Z',
    updatedAt: '2026-12-04T09:00:00Z',
  },
  {
    id: 'USR005',
    name: 'Sneha Gupta',
    email: 'sneha@example.com',
    role: 'TEACHER',
    isActive: true,
    createdAt: '2026-12-05T09:00:00Z',
    updatedAt: '2026-12-05T09:00:00Z',
  },
];