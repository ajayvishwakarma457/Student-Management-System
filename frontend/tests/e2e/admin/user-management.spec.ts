import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { navigateTo } from '../utils/navigation.helper';

const table = (page: Page) => page.getByRole('table', { name: 'System users' });
const row = (page: Page, email: string) => table(page).getByRole('row').filter({ has: page.getByRole('cell').filter({ hasText: email }) });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function openCreate(page: Page) {
  await button(page, 'Add User').click();
  await expect(page.getByRole('heading', { name: 'Create User', exact: true })).toBeVisible();
}
async function fillUser(page: Page, name: string, email: string, role = 'STUDENT') {
  await page.getByLabel('Full Name').fill(name);
  await page.getByLabel('Email Address').fill(email);
  await page.getByLabel('Role', { exact: true }).selectOption(role);
}
async function createUser(page: Page, name: string, email: string, role = 'STUDENT') {
  await openCreate(page);
  await fillUser(page, name, email, role);
  await button(page, 'Create User').click();
  await expect(page).toHaveURL(/\/admin\/users$/);
  await expect(row(page, email)).toBeVisible();
}

test.describe('User management', () => {
  test.beforeEach(async ({ adminPage }) => {
    await navigateTo(adminPage, 'ADMIN', 'Users');
    await expect(table(adminPage)).toBeVisible();
  });
  test('renders existing users', async ({ adminPage: p }) => {
    await expect(p.getByRole('heading', { name: 'User Management' })).toBeVisible();
    await expect(table(p).getByRole('row')).toHaveCount(6);
    for (const email of ['admin','rahul','priya','amit','sneha']) await expect(row(p, `${email}@example.com`)).toBeVisible();
  });
  test('opens and cancels create form', async ({ adminPage: p }) => {
    await openCreate(p);
    await expect(p.getByLabel('Role', { exact: true })).toHaveValue('STUDENT');
    await button(p, 'Cancel').click();
    await expect(p).toHaveURL(/\/admin\/users$/);
    await expect(table(p).getByRole('row')).toHaveCount(6);
  });
  for (const role of ['ADMIN', 'TEACHER', 'STUDENT']) {
    test(`creates ${role} user`, async ({ adminPage: p }) => {
      await createUser(p, 'E2E User', 'e2e@example.test', role);
      await expect(row(p, 'e2e@example.test').getByRole('cell', { name: role, exact: true })).toBeVisible();
      await expect(row(p, 'e2e@example.test').getByText('Active', { exact: true })).toBeVisible();
      await expect(p.getByText('User created successfully.', { exact: true })).toBeVisible();
    });
  }
  test('validates empty fields', async ({ adminPage: p }) => {
    await openCreate(p); await button(p, 'Create User').click();
    await expect(p.getByText('Name must contain at least 2 characters')).toBeVisible();
    await expect(p.getByText('Enter a valid email address')).toBeVisible();
  });
  test('rejects invalid email', async ({ adminPage: p }) => {
    await openCreate(p); await fillUser(p, 'Valid Name', 'invalid'); await button(p, 'Create User').click();
    await expect(p.getByText('Enter a valid email address')).toBeVisible();
    await expect(p).toHaveURL(/\/create$/);
  });
  test('rejects duplicate email regardless of case', async ({ adminPage: p }) => {
    await openCreate(p); await fillUser(p, 'Duplicate User', 'RAHUL@example.com'); await button(p, 'Create User').click();
    await expect(p.locator('form').getByRole('alert')).toHaveText('Email already exists.');
    await expect(p).toHaveURL(/\/create$/);
  });
  test('views user details and returns', async ({ adminPage: p }) => {
    await button(p, 'View Rahul Sharma').click();
    await expect(p.getByRole('heading', { name: 'User Details' })).toBeVisible();
    await expect(p.locator('dd').filter({ hasText: 'rahul@example.com' })).toBeVisible();
    await button(p, 'Back').click(); await expect(row(p, 'rahul@example.com')).toBeVisible();
  });
  test('edits name and email', async ({ adminPage: p }) => {
    await button(p, 'Edit Rahul Sharma').click();
    await expect(p.getByLabel('Full Name')).toHaveValue('Rahul Sharma');
    await fillUser(p, 'Updated Rahul', 'updated@example.test', 'TEACHER');
    await button(p, 'Update User').click();
    await expect(row(p, 'updated@example.test')).toContainText('Updated Rahul');
    await expect(row(p, 'rahul@example.com')).toHaveCount(0);
  });
  test('changes user role', async ({ adminPage: p }) => {
    await button(p, 'Edit Rahul Sharma').click();
    await expect(p.getByLabel('Role', { exact: true })).toHaveValue('TEACHER');
    await p.getByLabel('Role', { exact: true }).selectOption('STUDENT');
    await button(p, 'Update User').click();
    await expect(row(p, 'rahul@example.com').getByRole('cell', { name: 'STUDENT', exact: true })).toBeVisible();
  });
  test('deactivates user', async ({ adminPage: p }) => {
    await button(p, 'Deactivate Rahul Sharma').click(); await button(p, 'Confirm').click();
    await expect(row(p, 'rahul@example.com').getByText('Inactive', { exact: true })).toBeVisible();
  });
  test('reactivates user', async ({ adminPage: p }) => {
    await button(p, 'Activate Amit Verma').click(); await button(p, 'Confirm').click();
    await expect(row(p, 'amit@example.com').getByText('Active', { exact: true })).toBeVisible();
  });
  test('deletes user after confirmation', async ({ adminPage: p }) => {
    await button(p, 'Delete Rahul Sharma').click(); await expect(p.getByRole('heading', { name: 'Confirm deletion' })).toBeVisible();
    await button(p, 'Confirm').click(); await expect(p.getByText('Total users: 4', { exact: true })).toBeVisible();
    await expect(row(p, 'rahul@example.com')).toHaveCount(0);
  });
  test('cancels deletion', async ({ adminPage: p }) => {
    await button(p, 'Delete Rahul Sharma').click(); await button(p, 'Cancel').click();
    await expect(p.getByRole('heading', { name: 'Confirm deletion' })).toHaveCount(0);
    await expect(row(p, 'rahul@example.com')).toBeVisible();
  });
  test('protects administrator account', async ({ adminPage: p }) => {
    for (const action of ['Edit', 'Deactivate', 'Delete']) await expect(button(p, `${action} Demo Administrator`)).toBeDisabled();
    await button(p, 'View Demo Administrator').click(); await expect(button(p, 'Edit User')).toBeDisabled();
  });
  for (const search of ['Rahul Sharma', 'rahul@example.com']) {
    test(`searches by ${search}`, async ({ adminPage: p }) => {
      await p.getByLabel('Search users').fill(search);
      await expect(p.getByText('Total users: 1', { exact: true })).toBeVisible();
      await expect(row(p, 'rahul@example.com')).toBeVisible();
      await expect(row(p, 'priya@example.com')).toHaveCount(0);
    });
  }
  test('filters by role', async ({ adminPage: p }) => {
    await p.getByLabel('Filter by role').selectOption('TEACHER');
    await expect(p.getByText('Total users: 2', { exact: true })).toBeVisible();
    await expect(row(p, 'rahul@example.com')).toBeVisible(); await expect(row(p, 'sneha@example.com')).toBeVisible();
  });
  test('filters by status', async ({ adminPage: p }) => {
    await p.getByLabel('Filter by status').selectOption('INACTIVE');
    await expect(p.getByText('Total users: 1', { exact: true })).toBeVisible(); await expect(row(p, 'amit@example.com')).toBeVisible();
  });
  test('combines filters', async ({ adminPage: p }) => {
    await p.getByLabel('Filter by role').selectOption('STUDENT'); await p.getByLabel('Filter by status').selectOption('ACTIVE');
    await expect(p.getByText('Total users: 1', { exact: true })).toBeVisible(); await expect(row(p, 'priya@example.com')).toBeVisible();
  });
  test('shows empty search and recovers', async ({ adminPage: p }) => {
    await p.getByLabel('Search users').fill('no-such-user-xyz'); await expect(p.getByText('No users found', { exact: true })).toBeVisible();
    await p.getByLabel('Search users').clear(); await expect(p.getByText('Total users: 5', { exact: true })).toBeVisible();
  });
  test('disables pagination at single page boundaries', async ({ adminPage: p }) => {
    await expect(button(p, 'Previous')).toBeDisabled(); await expect(button(p, 'Next')).toBeDisabled();
  });
  test('navigates multiple pages', async ({ adminPage: p }) => {
    test.setTimeout(90000);
    for (let i = 0; i < 6; i++) await createUser(p, `Pagination User ${i}`, `pagination${i}@example.test`);
    await expect(p.getByText('Total users: 11', { exact: true })).toBeVisible();
    await expect(table(p).getByRole('row')).toHaveCount(11);
    await button(p, 'Next').click(); await expect(table(p).getByRole('row')).toHaveCount(2);
    await expect(button(p, 'Next')).toBeDisabled(); await expect(button(p, 'Previous')).toBeEnabled();
    await button(p, 'Previous').click(); await expect(table(p).getByRole('row')).toHaveCount(11);
  });
});
