import { test, expect } from '../fixtures/test.fixture';
import { ROLE_HOME, ROUTES, TEST_ROLES } from '../fixtures/test-data';
import { loginAs, logout } from '../utils/auth.helper';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import type { Page } from '@playwright/test';

// Vite serves the same router module used by the running application.
// Navigate without a document reload so the in-memory session survives.
async function navigateWithinApp(page: Page, path: string) {
  await page.evaluate(async (destination) => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(destination);
  }, path);
}

const portalRoutes = {
  ADMIN: ROUTES.ADMIN,
  TEACHER: ROUTES.TEACHER,
  STUDENT: ROUTES.STUDENT,
};

for (const role of TEST_ROLES) {
  test(`anonymous access to ${role} dashboard redirects to login`, async ({ page }) => {
    await page.goto(ROLE_HOME[role]);
    await expectLoginPage(page);
  });

  test(`${role} can access own portal root`, async ({ page }) => {
    await loginAs(page, role);
    await navigateWithinApp(page, portalRoutes[role].ROOT);
    await expectDashboard(page, role);
  });

  test(`${role} is redirected from the public login route`, async ({ page }) => {
    await loginAs(page, role);
    await navigateWithinApp(page, ROUTES.LOGIN);
    await expectDashboard(page, role);
  });

  test(`${role} is redirected from the application root`, async ({ page }) => {
    await loginAs(page, role);
    await navigateWithinApp(page, ROUTES.HOME);
    await expectDashboard(page, role);
  });

  for (const otherRole of TEST_ROLES) {
    if (role === otherRole) continue;
    test(`${role} cannot access ${otherRole} dashboard`, async ({ page }) => {
      await loginAs(page, role);
      await navigateWithinApp(page, ROLE_HOME[otherRole]);
      await expectPath(page, ROUTES.UNAUTHORIZED);
      await expect(page.getByRole('navigation', { name: `${otherRole} navigation`, exact: true })).toHaveCount(0);
      // Returning to the original portal proves the session was not lost.
      await navigateWithinApp(page, ROLE_HOME[role]);
      await expectDashboard(page, role);
    });
  }

  test(`${role} sidebar exposes only its own portal links`, async ({ page }) => {
    await loginAs(page, role);
    const nav = page.getByRole('navigation', { name: `${role} navigation`, exact: true });
    await expect(nav).toBeVisible();
    const expected = Object.values(portalRoutes[role]).filter(path => path !== portalRoutes[role].ROOT);
    await expect(nav.getByRole('link')).toHaveCount(expected.length);
    const hrefs = await nav.getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href')));
    expect([...hrefs].sort()).toEqual([...expected].sort());
  });
}

test('anonymous application root redirects to login', async ({ page }) => {
  await page.goto(ROUTES.HOME);
  await expectLoginPage(page);
});

test('anonymous access to admin audit logs redirects to login', async ({ page }) => {
  await page.goto(ROUTES.ADMIN.AUDIT_LOGS);
  await expectLoginPage(page);
});

test('logout prevents protected client-side navigation', async ({ page }) => {
  await loginAs(page, 'ADMIN');
  await logout(page);
  await navigateWithinApp(page, ROUTES.ADMIN.USERS);
  await expectLoginPage(page);
});
