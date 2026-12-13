import { useQuery } from '@tanstack/react-query';

import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';
import { useDebounce } from '../../../hooks/useDebounce';

import { queryKeys } from
  '../../../constants/query-keys';

import { auditLogService } from
  '../services/audit-log.service';

import type { AuditLogFilters } from
  '../types/audit-log.types';

function useAuditLogAccess() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  return {
    user,

    enabled:
      env.IS_DEVELOPMENT &&
      env.ENABLE_MOCK_AUTH &&
      status === 'authenticated' &&
      user?.role === ROLES.ADMIN,
  };
}

export function useAuditLogs(
  filters: AuditLogFilters
) {
  const { user, enabled } = useAuditLogAccess();

  const debouncedSearch = useDebounce(filters.search, 300);
  const queryFilters = { ...filters, search: debouncedSearch };

  return useQuery({
    queryKey: [
      ...queryKeys.auditLogs.all,
      'list',
      user?.id,
      queryFilters,
    ],

    queryFn: () =>
      auditLogService.getLogs(queryFilters),

    enabled,
  });
}

export function useAuditLog(id: string) {
  const { user, enabled } = useAuditLogAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.auditLogs.all,
      'detail',
      user?.id,
      id,
    ],

    queryFn: () =>
      auditLogService.getLog(id),

    enabled: enabled && Boolean(id),
  });
}

export function useAuditLogStatistics() {
  const { user, enabled } = useAuditLogAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.auditLogs.all,
      'statistics',
      user?.id,
    ],

    queryFn: () =>
      auditLogService.getStatistics(),

    enabled,
  });
}