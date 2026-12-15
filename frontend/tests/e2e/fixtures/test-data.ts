import { ROLE_HOME, ROUTES } from '../../../src/constants/routes';
import { MOCK_USERS, MOCK_PASSWORD } from '../../../src/mocks/auth.mock';
import type { Role } from '../../../src/constants/roles';

export { ROLE_HOME, ROUTES };
export type { Role };
export const TEST_ROLES = ['ADMIN', 'TEACHER', 'STUDENT'] as const;
export function credentialsFor(role: Role) {
  const user = MOCK_USERS.find(item => item.role === role);
  if (!user) throw new Error(`Missing demo account: ${role}`);
  return { email: user.email, password: MOCK_PASSWORD };
}
