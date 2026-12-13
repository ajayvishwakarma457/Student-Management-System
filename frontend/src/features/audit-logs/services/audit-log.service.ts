import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';
import { ApiError } from '../../../utils/api-error';

import { auditLogRepository } from
  '../../../mocks/audit-log.repository';

import type {
  AuditLog,
  AuditLogFilters,
  AuditLogStatistics,
  AuditLogListResponse,
} from '../types/audit-log.types';

function ensureAdmin(): void {
  const { user, status } = useAuthStore.getState();

  if (
    !env.IS_DEVELOPMENT ||
    !env.ENABLE_MOCK_AUTH ||
    status !== 'authenticated' ||
    user?.role !== ROLES.ADMIN
  ) {
    throw new ApiError(
      'Administrator access required.',
      'FORBIDDEN',
      403
    );
  }
}

function getInstitutionDate(value: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));

  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
}

export const auditLogService = {
  async getLogs(
    filters: AuditLogFilters
  ): Promise<AuditLogListResponse> {
    ensureAdmin();

    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate
    ) {
      throw new ApiError(
        'Start date must not be after end date.',
        'VALIDATION_ERROR',
        400
      );
    }

    const search = filters.search
      .trim()
      .toLowerCase();

    const records = auditLogRepository
      .getAll()
      .filter((record) => {
        const matchesSearch =
          `${record.event} ${record.actorName} ${record.resource} ${record.description}`
            .toLowerCase()
            .includes(search);

        const matchesSeverity =
          filters.severity === 'ALL' ||
          record.severity === filters.severity;

        const matchesOutcome =
          filters.outcome === 'ALL' ||
          record.outcome === filters.outcome;

        const matchesEvent =
          filters.event === 'ALL' ||
          record.event === filters.event;

        const date = getInstitutionDate(
          record.createdAt
        );

        const matchesStartDate =
          !filters.startDate ||
          date >= filters.startDate;

        const matchesEndDate =
          !filters.endDate ||
          date <= filters.endDate;

        return (
          matchesSearch &&
          matchesSeverity &&
          matchesOutcome &&
          matchesEvent &&
          matchesStartDate &&
          matchesEndDate
        );
      })
      .sort(
        (a, b) =>
          b.createdAt.localeCompare(a.createdAt)
      );

    const total = records.length;

    const limit = Math.max(
      1,
      Math.min(100, Math.trunc(filters.limit) || 10)
    );

    const totalPages = Math.max(
      1,
      Math.ceil(total / limit)
    );

    const page = Math.max(
      1,
      Math.min(
        Math.trunc(filters.page) || 1,
        totalPages
      )
    );

    const start = (page - 1) * limit;

    return {
      items: records.slice(start, start + limit),

      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  },

  async getLog(id: string): Promise<AuditLog> {
    ensureAdmin();

    const record = auditLogRepository
      .getAll()
      .find((item) => item.id === id);

    if (!record) {
      throw new ApiError(
        'Audit log not found.',
        'NOT_FOUND',
        404
      );
    }

    return record;
  },

  async getStatistics(): Promise<AuditLogStatistics> {
    ensureAdmin();

    const records = auditLogRepository.getAll();

    return {
      totalEvents: records.length,

      successfulEvents: records.filter(
        (item) => item.outcome === 'SUCCESS'
      ).length,

      failedEvents: records.filter(
        (item) => item.outcome === 'FAILURE'
      ).length,

      criticalEvents: records.filter(
        (item) => item.severity === 'CRITICAL'
      ).length,
    };
  },
};