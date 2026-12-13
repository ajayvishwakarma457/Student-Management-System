import type {
  AuditLog,
} from '../features/audit-logs/types/audit-log.types';

const records: AuditLog[] = [
  {
    id: 'AUD001',
    event: 'LOGIN_SUCCESS',
    actorId: 'demo-admin',
    actorName: 'Demo Admin',
    actorRole: 'ADMIN',
    resource: 'Authentication',
    resourceId: null,
    severity: 'INFO',
    outcome: 'SUCCESS',
    description: 'Administrator signed in.',
    createdAt: '2026-12-13T05:15:12.000Z',
  },
  {
    id: 'AUD002',
    event: 'LOGIN_FAILED',
    actorId: null,
    actorName: 'Unknown',
    actorRole: 'UNKNOWN',
    resource: 'Authentication',
    resourceId: null,
    severity: 'WARNING',
    outcome: 'FAILURE',
    description: 'Authentication failed.',
    createdAt: '2026-12-13T05:12:08.000Z',
  },
  {
    id: 'AUD003',
    event: 'RESOURCE_CREATED',
    actorId: 'demo-admin',
    actorName: 'Demo Admin',
    actorRole: 'ADMIN',
    resource: 'Students',
    resourceId: 'ST001',
    severity: 'INFO',
    outcome: 'SUCCESS',
    description: 'A student record was created.',
    createdAt: '2026-12-13T05:10:15.000Z',
  },
  {
    id: 'AUD004',
    event: 'ACCESS_DENIED',
    actorId: 'mock-student-001',
    actorName: 'Demo Student',
    actorRole: 'STUDENT',
    resource: 'Admin Portal',
    resourceId: null,
    severity: 'CRITICAL',
    outcome: 'FAILURE',
    description: 'Administrator access was denied.',
    createdAt: '2026-12-13T05:08:22.000Z',
  },
  {
    id: 'AUD005',
    event: 'ROLE_CHANGED',
    actorId: 'demo-admin',
    actorName: 'Demo Admin',
    actorRole: 'ADMIN',
    resource: 'Users',
    resourceId: 'demo-user',
    severity: 'WARNING',
    outcome: 'SUCCESS',
    description: 'A user role was modified.',
    createdAt: '2026-12-13T05:05:10.000Z',
  },
  {
    id: 'AUD006',
    event: 'LOGOUT',
    actorId: 'mock-teacher-001',
    actorName: 'Demo Teacher',
    actorRole: 'TEACHER',
    resource: 'Authentication',
    resourceId: null,
    severity: 'INFO',
    outcome: 'SUCCESS',
    description: 'Teacher signed out.',
    createdAt: '2026-12-13T05:00:05.000Z',
  },
];

export const auditLogRepository = {
  getAll(): AuditLog[] {
    return structuredClone(records);
  },

  append(record: AuditLog): void {
    records.push(structuredClone(record));
  },
};