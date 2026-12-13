import { ROLES } from '../constants/roles';

import PortalLayout from './PortalLayout';

export default function AdminLayout() {
  return (
    <PortalLayout role={ROLES.ADMIN} />
  );
}