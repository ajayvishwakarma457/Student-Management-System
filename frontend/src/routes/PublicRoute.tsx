import {
  Navigate,
  Outlet,
} from 'react-router-dom';

import { useAuthStore } from '../stores';
import { ROLE_HOME } from '../constants/routes';
import { env } from '../config/env';

export default function PublicRoute() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  if (
    env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user
  ) {
    return (
      <Navigate
        to={ROLE_HOME[user.role]}
        replace
      />
    );
  }

  return <Outlet />;
}