import {
  Navigate,
  Outlet,
} from 'react-router-dom';

import { useAuthStore } from '../stores';
import { ROLE_HOME } from '../constants/routes';

export default function PublicRoute() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  if (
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