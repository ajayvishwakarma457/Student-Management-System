import type { Role } from '../../../constants/roles';

export type AuditEvent =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'SESSION_EXPIRED'
  | 'ACCESS_DENIED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_DELETED'
  | 'ROLE_CHANGED'
  | 'PASSWORD_CHANGED'
  | 'ACCOUNT_DISABLED'
  | 'RESOURCE_CREATED'
  | 'RESOURCE_UPDATED'
  | 'RESOURCE_DELETED';

export type AuditSeverity =
  | 'INFO'
  | 'WARNING'
  | 'CRITICAL';

export type AuditOutcome =
  | 'SUCCESS'
  | 'FAILURE';

export interface AuditLog {
  readonly id: string;
  readonly event: AuditEvent;
  readonly actorId: string | null;
  readonly actorName: string;
  readonly actorRole: Role | 'UNKNOWN';
  readonly resource: string;
  readonly resourceId: string | null;
  readonly severity: AuditSeverity;
  readonly outcome: AuditOutcome;
  readonly description: string;
  readonly createdAt: string;
}

export interface AuditLogFilters {
  search: string;
  severity: AuditSeverity | 'ALL';
  outcome: AuditOutcome | 'ALL';
  event: AuditEvent | 'ALL';
  startDate: string;
  endDate: string;
  page: number;
  limit: number;
}

export interface AuditLogStatistics {
  totalEvents: number;
  successfulEvents: number;
  failedEvents: number;
  criticalEvents: number;
}

export interface AuditLogListResponse {
  items: AuditLog[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}