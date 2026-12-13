import { ROLES } from '../constants/roles';

import PortalLayout from './PortalLayout';

export default function TeacherLayout() {
  return (
    <PortalLayout role={ROLES.TEACHER} />
  );
}