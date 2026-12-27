import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '../../../stores';

import { ROLES } from '../../../constants/roles';

import { queryKeys } from '../../../constants/query-keys';

import { dashboardService } from '../services/dashboard.service';

export function useAdminDashboard() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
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
      status === 'authenticated' &&
      Boolean(user?.id) &&
      user?.role === ROLES.ADMIN,

    staleTime: 60 * 1000,

    gcTime: 5 * 60 * 1000,

    refetchOnWindowFocus: true,

    retry: false,
  });
}