import PageLoader from '../components/common/PageLoader';
import {
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom';

import { useAuthStore } from '../stores';
import { ROUTES } from '../constants/routes';

export default function ProtectedRoute() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const location = useLocation();
  if (status === 'restoring' || status === 'restore-error') return <PageLoader />;

  if (
    status !== 'authenticated' ||
    !user
  ) {
    return (
      <Navigate
        to={ROUTES.LOGIN}
        replace
        state={{
          from: location.pathname,
        }}
      />
    );
  }

  return <Outlet />;
}