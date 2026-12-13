import type { Teacher } from
  '../features/teachers/types/teacher.types';

const timestamp = '2026-12-01T09:00:00Z';

export const teacherRepository = {
  teachers: [
    {
      id: 'TCH001',
      employeeCode: 'EMP001',
      firstName: 'Rajesh',
      lastName: 'Sharma',
      email: 'rajesh@example.com',
      phone: '+12025550101',
      qualification: 'M.Tech',
      specialization: 'Computer Science',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'TCH002',
      employeeCode: 'EMP002',
      firstName: 'Neha',
      lastName: 'Patel',
      email: 'neha@example.com',
      phone: '+12025550102',
      qualification: 'M.Sc',
      specialization: 'Mathematics',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'TCH003',
      employeeCode: 'EMP003',
      firstName: 'Amit',
      lastName: 'Singh',
      email: 'amit@example.com',
      phone: '+12025550103',
      qualification: 'Ph.D',
      specialization: 'Physics',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'TCH004',
      employeeCode: 'EMP004',
      firstName: 'Pooja',
      lastName: 'Gupta',
      email: 'pooja@example.com',
      phone: '+12025550104',
      qualification: 'M.A',
      specialization: 'English',
      status: 'INACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ] as Teacher[],
};