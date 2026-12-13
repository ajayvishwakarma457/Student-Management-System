import type {
  PaginationParams,
} from '../types/api.types';

function createQueryKeys(resource: string) {
  return {
    all: [resource] as const,

    lists: () =>
      [resource, 'list'] as const,

    list: (params: PaginationParams = {}) =>
      [resource, 'list', params] as const,

    details: () =>
      [resource, 'detail'] as const,

    detail: (id: string) =>
      [resource, 'detail', id] as const,
  };
}

export const queryKeys = {
  users: createQueryKeys('users'),

  students: createQueryKeys('students'),

  studentProfiles: createQueryKeys('student-profiles'),

  teachers: createQueryKeys('teachers'),

  courses: createQueryKeys('courses'),

  subjects: createQueryKeys('subjects'),

  enrollments: createQueryKeys('enrollments'),

  attendance: createQueryKeys('attendance'),

  exams: createQueryKeys('exams'),

  results: createQueryKeys('results'),

  auditLogs: createQueryKeys('audit-logs'),

  dashboard: createQueryKeys('dashboard'),

  teacherPortal: createQueryKeys('teacher-portal'),

  studentPortal: createQueryKeys('student-portal'),
};