import { useAuthStore } from '../../src/stores/auth.store';
import { MOCK_USERS } from '../../src/mocks/auth.mock';
import type { AuthUser } from '../../src/types/auth.types';

export async function loginAs(role: AuthUser['role']) {
  const user = MOCK_USERS.find((item) => item.role === role);
  if (!user) throw new Error(`No mock user for ${role}`);
  await useAuthStore.getState().setSession({ user: { ...user }, expiresAt: Date.now() + 3_600_000 });
  return user;
}
