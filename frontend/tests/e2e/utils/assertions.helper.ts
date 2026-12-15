import { expect, type Page } from '@playwright/test';
import { ROLE_HOME, ROUTES, type Role } from '../fixtures/test-data';

export async function expectPath(page: Page, path: string) {
  await expect(page).toHaveURL(url => url.pathname === path);
}
export async function expectLoginPage(page: Page) {
  await expectPath(page, ROUTES.LOGIN);
  await expect(page.getByRole('button', { name: 'Sign In', exact: true })).toBeVisible();
}
export async function expectDashboard(page: Page, role: Role) {
  await expectPath(page, ROLE_HOME[role]);
  await expect(page.getByRole('button', { name: 'Open account menu' })).toBeVisible();
}
export async function expectHeading(page: Page, name: string) {
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}
