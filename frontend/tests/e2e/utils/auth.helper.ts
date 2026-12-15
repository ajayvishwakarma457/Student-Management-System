import type { Page } from '@playwright/test';
import { credentialsFor, ROUTES, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage } from './assertions.helper';

export async function loginAs(page: Page, role: Role) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  const credentials = credentialsFor(role);
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expectDashboard(page, role);
}
export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Open account menu' }).click();
  await page.getByRole('menuitem', { name: 'Logout', exact: true }).click();
  await expectLoginPage(page);
}
