import type {
  Course,
  Subject,
} from '../features/academic/types/academic.types';

const timestamp = '2026-12-01T09:00:00Z';

export const academicRepository = {
  courses: [
    {
      id: 'CR001',
      code: 'CS101',
      name: 'Computer Science',
      description: 'Computer science fundamentals.',
      teacherId: 'TCH001',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'CR002',
      code: 'WD101',
      name: 'Web Development',
      description: 'Frontend and backend development.',
      teacherId: 'TCH001',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'CR003',
      code: 'MA101',
      name: 'Mathematics',
      description: 'Applied mathematics.',
      teacherId: 'TCH002',
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ] as Course[],

  subjects: [
    {
      id: 'SB001',
      code: 'DS101',
      name: 'Data Structures',
      description: 'Fundamental data structures.',
      courseId: 'CR001',
      credits: 4,
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'SB002',
      code: 'AL101',
      name: 'Algorithms',
      description: 'Algorithm design and analysis.',
      courseId: 'CR001',
      credits: 4,
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'SB003',
      code: 'RE101',
      name: 'React.js',
      description: 'Modern frontend development.',
      courseId: 'CR002',
      credits: 3,
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'SB004',
      code: 'ND101',
      name: 'Node.js',
      description: 'Backend application development.',
      courseId: 'CR002',
      credits: 4,
      status: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ] as Subject[],
};