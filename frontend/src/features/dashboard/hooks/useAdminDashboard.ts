import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '../../../stores';

import { ROLES } from '../../../constants/roles';

import { queryKeys } from '../../../constants/query-keys';

import { env } from '../../../config/env';

import { dashboardService } from '../services/dashboard.service';

export function useAdminDashboard() {
  const user = useAuthStore(
    (state) => state.user
  );

  return useQuery({
    queryKey: [
      ...queryKeys.dashboard.all,
      'admin',
      user?.id,
    ],

    queryFn: ({ signal }) =>
      dashboardService.getAdminDashboard(signal),

    enabled:
      env.IS_DEVELOPMENT &&
      env.ENABLE_MOCK_AUTH &&
      user?.role === ROLES.ADMIN,

    staleTime: 60 * 1000,

    gcTime: 5 * 60 * 1000,

    refetchOnWindowFocus: true,

    retry: false,
  });
}