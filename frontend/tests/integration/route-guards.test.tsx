import '../utils/integration-setup';
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from '../../src/routes/ProtectedRoute';
import PublicRoute from '../../src/routes/PublicRoute';
import RoleGuard from '../../src/routes/RoleGuard';
import RoleRedirect from '../../src/routes/RoleRedirect';
import { ROUTES, ROLE_HOME } from '../../src/constants/routes';
import { ROLES, type Role } from '../../src/constants/roles';
import { useAuthStore } from '../../src/stores/auth.store';
import { renderWithProviders } from '../utils/render-with-providers';
import { loginAs } from '../utils/test-auth';

const roles = [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT] as const;
const deniedPairs: [Role, Role][] = [
  [ROLES.ADMIN, ROLES.TEACHER],
  [ROLES.ADMIN, ROLES.STUDENT],
  [ROLES.TEACHER, ROLES.ADMIN],
  [ROLES.TEACHER, ROLES.STUDENT],
  [ROLES.STUDENT, ROLES.ADMIN],
  [ROLES.STUDENT, ROLES.TEACHER],
];

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

function TestRoutes() {
  return <>
    <LocationProbe />
    <Routes>
      <Route path={ROUTES.HOME} element={<RoleRedirect />} />
      <Route element={<PublicRoute />}>
        <Route path={ROUTES.LOGIN} element={<h1>Login page</h1>} />
      </Route>
      <Route element={<ProtectedRoute />}>
        {roles.map(role => (
          <Route key={role} element={<RoleGuard allowedRoles={[role]} />}>
            <Route path={ROLE_HOME[role]} element={<h1>{role} dashboard</h1>} />
          </Route>
        ))}
      </Route>
      <Route path={ROUTES.UNAUTHORIZED} element={<h1>Unauthorized page</h1>} />
    </Routes>
  </>;
}

function openRoute(route: string) {
  return renderWithProviders(<TestRoutes />, { route });
}

async function expectDestination(path: string, heading: string) {
  expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  expect(screen.getByTestId('location').textContent).toBe(path);
}

describe('Protected routes and RBAC integration', () => {
  it('redirects an unauthenticated visitor to login', async () => {
    openRoute(ROUTES.ADMIN.DASHBOARD);
    await expectDestination(ROUTES.LOGIN, 'Login page');
  });

  it.each(roles)('allows %s to access their own dashboard', async role => {
    await loginAs(role);
    openRoute(ROLE_HOME[role]);
    await expectDestination(ROLE_HOME[role], `${role} dashboard`);
  });

  it.each(deniedPairs)('denies %s access to the %s dashboard', async (actor, target) => {
    await loginAs(actor);
    openRoute(ROLE_HOME[target]);
    await expectDestination(ROUTES.UNAUTHORIZED, 'Unauthorized page');
    expect(screen.queryByRole('heading', { name: `${target} dashboard` })).not.toBeInTheDocument();
  });

  it('redirects an expired session to login', async () => {
    await loginAs(ROLES.ADMIN);
    // Seed an expired session so the real AuthProvider checks it on mount.
    useAuthStore.setState({ expiresAt: Date.now() - 1 });
    openRoute(ROUTES.ADMIN.DASHBOARD);
    await expectDestination(ROUTES.LOGIN, 'Login page');
    expect(useAuthStore.getState().sessionEndReason).toBe('expired');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it.each(roles)('redirects authenticated %s away from login', async role => {
    await loginAs(role);
    openRoute(ROUTES.LOGIN);
    await expectDestination(ROLE_HOME[role], `${role} dashboard`);
  });

  it('redirects an unauthenticated root visitor to login', async () => {
    openRoute(ROUTES.HOME);
    await expectDestination(ROUTES.LOGIN, 'Login page');
  });

  it.each(roles)('redirects %s from root to their dashboard', async role => {
    await loginAs(role);
    openRoute(ROUTES.HOME);
    await expectDestination(ROLE_HOME[role], `${role} dashboard`);
  });
});
