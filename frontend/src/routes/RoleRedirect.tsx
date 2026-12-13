import { Navigate } from 'react-router-dom';

import { useAuthStore } from '../stores';

import {
  ROLE_HOME,
  ROUTES,
} from '../constants/routes';

import { env } from '../config/env';

export default function RoleRedirect() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  const destination =
    env.ENABLE_MOCK_AUTH &&
    status === 'authenticated' &&
    user
      ? ROLE_HOME[user.role]
      : ROUTES.LOGIN;

  return (
    <Navigate
      to={destination}
      replace
    />
  );
}