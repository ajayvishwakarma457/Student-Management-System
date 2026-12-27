import { useQuery } from '@tanstack/react-query';

import { env } from '../../../config/env';
import { ROLES } from '../../../constants/roles';
import { useAuthStore } from '../../../stores';

import { queryKeys } from
  '../../../constants/query-keys';

import { teacherPortalService } from
  '../services/teacher-portal.service';

import type { TeacherResource } from
  '../types/teacher-portal.types';

// ==========================================
// Teacher Resource Access (Mock Mode)
// ==========================================

function useTeacherAccess() {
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
      user?.role === ROLES.TEACHER,
  };
}

// ==========================================
// Teacher Dashboard (Real Backend API)
// ==========================================

export function useTeacherDashboard() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const enabled =
    !env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user?.role === ROLES.TEACHER &&
    Boolean(user.id);

  return useQuery({
    queryKey: [
      ...queryKeys.teacherPortal.all,
      'dashboard',
      user?.id,
    ],

    queryFn: ({ signal }) =>
      teacherPortalService.getDashboard(signal),

    enabled,
  });
}

// ==========================================
// Teacher Resources (Existing Mock Mode)
// ==========================================

export function useTeacherResources(
  resource: TeacherResource
) {
  const { user, enabled } = useTeacherAccess();

  return useQuery({
    queryKey: [
      ...queryKeys.teacherPortal.all,
      resource,
      user?.id,
    ],

    queryFn: () =>
      teacherPortalService.getResources(resource),

    enabled,
  });
}