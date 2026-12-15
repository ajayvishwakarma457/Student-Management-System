import { test, expect } from '../fixtures/test.fixture';
import { credentialsFor, ROUTES, TEST_ROLES } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage } from '../utils/assertions.helper';
import { loginAs, logout } from '../utils/auth.helper';
import { AUTH_CONFIG } from '../../../src/constants/auth';
import type { Page } from '@playwright/test';

const email = (page: Page) => page.getByLabel('Email address', { exact: true });
const password = (page: Page) => page.getByLabel('Password', { exact: true });
const submit = (page: Page) => page.getByRole('button', { name: 'Sign In', exact: true });

async function openLogin(page: Page) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
}

async function fillLogin(page: Page, address: string, secret: string) {
  await email(page).fill(address);
  await password(page).fill(secret);
}

test('displays login form', async ({ page }) => {
  await openLogin(page);
  await expect(page.getByRole('heading', { name: 'Student Management System' })).toBeVisible();
  await expect(email(page)).toBeVisible();
  await expect(password(page)).toBeVisible();
});

for (const role of TEST_ROLES) {
  test(`signs in as ${role} and redirects to dashboard`, async ({ page }) => {
    await loginAs(page, role);
    await expectDashboard(page, role);
  });
  test(`autofills ${role} demo credentials`, async ({ page }) => {
    await openLogin(page);
    await page.getByRole('button', { name: role.toLowerCase(), exact: true }).click();
    const credentials = credentialsFor(role);
    await expect(email(page)).toHaveValue(credentials.email);
    await expect(password(page)).toHaveValue(credentials.password);
    await submit(page).click();
    await expectDashboard(page, role);
  });
}

for (const [name, address, secret] of [
  ['unknown email', 'unknown@example.test', credentialsFor('ADMIN').password],
  ['incorrect password', credentialsFor('ADMIN').email, 'IncorrectPassword!'],
] as const) {
  test(`rejects ${name} and clears password`, async ({ page }) => {
    await openLogin(page);
    await fillLogin(page, address, secret);
    await submit(page).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
    await expect(password(page)).toHaveValue('');
    await expectLoginPage(page);
  });
}

for (const [name, address, secret, message] of [
  ['empty email', '', 'Demo@123', 'Email is required.'],
  ['empty password', 'admin@example.com', '', 'Password is required.'],
  ['invalid email format', 'not-an-email', 'Demo@123', 'Enter a valid email address.'],
  ['oversized email', `${'a'.repeat(250)}@example.com`, 'Demo@123', 'Email is too long.'],
  ['oversized password', 'admin@example.com', 'a'.repeat(129), 'Password is too long.'],
] as const) {
  test(`validates ${name}`, async ({ page }) => {
    await openLogin(page);
    await fillLogin(page, address, secret);
    await submit(page).click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expectLoginPage(page);
  });
}

test('toggles password visibility', async ({ page }) => {
  await openLogin(page);
  await password(page).fill('Demo@123');
  await expect(password(page)).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password(page)).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password(page)).toHaveAttribute('type', 'password');
  await expect(password(page)).toHaveValue('Demo@123');
});

test('normalizes email whitespace and case', async ({ page }) => {
  await openLogin(page);
  await fillLogin(page, ' ADMIN@EXAMPLE.COM ', credentialsFor('ADMIN').password);
  await submit(page).click();
  await expectDashboard(page, 'ADMIN');
});

test('allows retry after invalid credentials', async ({ page }) => {
  await openLogin(page);
  await fillLogin(page, credentialsFor('ADMIN').email, 'wrong');
  await submit(page).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
  await expect(password(page)).toHaveValue('');
  await password(page).fill(credentialsFor('ADMIN').password);
  await submit(page).click();
  await expectDashboard(page, 'ADMIN');
});

test('expires the mock session', async ({ page }) => {
  await page.clock.install();
  await loginAs(page, 'ADMIN');
  await page.clock.fastForward(AUTH_CONFIG.MOCK_SESSION_DURATION + AUTH_CONFIG.SESSION_CHECK_INTERVAL * 2);
  await expectLoginPage(page);
  await expect(page.getByRole('alert')).toContainText('Your session has expired.');
});

test('logout prevents protected page access', async ({ adminPage }) => {
  await logout(adminPage);
  await adminPage.goto(ROUTES.ADMIN.DASHBOARD);
  await expectLoginPage(adminPage);
});

test('reload clears the in-memory session', async ({ studentPage }) => {
  await studentPage.reload();
  await expectLoginPage(studentPage);
});

test('browser back after logout cannot restore protected content', async ({ adminPage }) => {
  await adminPage.getByRole('link', { name: 'Users', exact: true }).click();
  await expect(adminPage).toHaveURL(url => url.pathname === ROUTES.ADMIN.USERS);
  await logout(adminPage);
  await adminPage.goBack();
  await expectLoginPage(adminPage);
  await expect(adminPage.getByRole('button', { name: 'Open account menu' })).toHaveCount(0);
});
