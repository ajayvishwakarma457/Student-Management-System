import PageLoader from '../components/common/PageLoader';
import { Navigate } from 'react-router-dom';

import { useAuthStore } from '../stores';

import {
  ROLE_HOME,
  ROUTES,
} from '../constants/routes';


export default function RoleRedirect() {
  const user = useAuthStore(
    (state) => state.user
  );

  const status = useAuthStore(
    (state) => state.status
  );

  if (status === 'restoring' || status === 'restore-error') return <PageLoader />;

  const destination =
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