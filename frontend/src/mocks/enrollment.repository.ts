import type { Enrollment } from
  '../features/enrollments/types/enrollment.types';

const timestamp = '2026-12-01T09:00:00Z';

export const enrollmentRepository = {
  enrollments: [
    {
      id: 'EN001',
      studentId: 'ST001',
      courseId: 'CR001',
      enrollmentDate: '2026-12-01',
      status: 'ACTIVE',
      notes: 'Regular enrollment.',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'EN002',
      studentId: 'ST001',
      courseId: 'CR002',
      enrollmentDate: '2026-12-01',
      status: 'ACTIVE',
      notes: '',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'EN003',
      studentId: 'ST002',
      courseId: 'CR001',
      enrollmentDate: '2026-12-01',
      status: 'ACTIVE',
      notes: '',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ] as Enrollment[],
};