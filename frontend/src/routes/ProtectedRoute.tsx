import {
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom';

import { useAuthStore } from '../stores';
import { ROUTES } from '../constants/routes';
import { env } from '../config/env';

export default function ProtectedRoute() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const location = useLocation();

  if (
    !env.ENABLE_MOCK_AUTH ||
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