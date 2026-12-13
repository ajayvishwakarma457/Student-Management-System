import { ROLES } from '../constants/roles';

import PortalLayout from './PortalLayout';

export default function StudentLayout() {
  return (
    <PortalLayout role={ROLES.STUDENT} />
  );
}