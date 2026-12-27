import PageLoader from '../components/common/PageLoader';
import {
  Navigate,
  Outlet,
} from 'react-router-dom';

import { useAuthStore } from '../stores';
import { ROUTES } from '../constants/routes';

import type { Role } from '../constants/roles';

interface RoleGuardProps {
  allowedRoles: readonly Role[];
}

export default function RoleGuard({
  allowedRoles,
}: RoleGuardProps) {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore((state) => state.status);
  if (status === 'restoring' || status === 'restore-error') return <PageLoader />;

  if (status !== 'authenticated' || !user) {
    return (
      <Navigate
        to={ROUTES.LOGIN}
        replace
      />
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={ROUTES.UNAUTHORIZED}
        replace
      />
    );
  }

  return <Outlet />;
}