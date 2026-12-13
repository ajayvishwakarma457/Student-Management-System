import type { Student } from
  '../features/students/types/student.types';

import type { StudentProfile } from
  '../features/student-profiles/types/student-profile.types';

const timestamp = '2026-12-01T09:00:00Z';

export const studentRepository = {
  students: [
    {
      id: 'ST001',
      firstName: 'Rahul',
      lastName: 'Sharma',
      email: 'rahul@example.com',
      rollNumber: 'ROLL001',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'ST002',
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'priya@example.com',
      rollNumber: 'ROLL002',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'ST003',
      firstName: 'Amit',
      lastName: 'Verma',
      email: 'amit@example.com',
      rollNumber: 'ROLL003',
      status: 'INACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ] as Student[],

  profiles: [
    {
      id: 'SP001',
      studentId: 'ST001',
      dateOfBirth: '2005-05-15',
      gender: 'MALE',
      phone: '+12025550101',
      address: 'Demo Student Address',
      guardianName: 'Demo Guardian',
      guardianPhone: '+12025550102',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ] as StudentProfile[],
};