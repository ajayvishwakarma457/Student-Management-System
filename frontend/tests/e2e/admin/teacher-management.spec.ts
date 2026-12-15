import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { navigateTo } from '../utils/navigation.helper';

const row = (page: Page, code: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name: code, exact: true }) });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const data = {
  'Employee Code': 'E2E-001', 'First Name': 'Test', 'Last Name': 'Faculty',
  'Email Address': 'faculty-e2e@example.com', 'Phone Number': '+12025550199',
  Qualification: 'M.Tech', Specialization: 'Software Engineering',
};
async function openCreate(page: Page) {
  await button(page, 'Add Teacher').click();
  await expect(page.getByRole('heading', { name: 'Create Teacher' })).toBeVisible();
}
async function fill(page: Page, overrides: Record<string, string> = {}) {
  for (const [label, value] of Object.entries({ ...data, ...overrides }))
    await page.getByLabel(label, { exact: true }).fill(value);
}
async function create(page: Page, overrides: Record<string, string> = {}) {
  await openCreate(page);
  await fill(page, overrides);
  await button(page, 'Create Teacher').click();
  await expect(page.getByRole('heading', { name: 'Teacher Details' })).toBeVisible();
  await button(page, 'Back').click();
  await expect(row(page, overrides['Employee Code'] ?? data['Employee Code'])).toBeVisible();
}

test.beforeEach(async ({ adminPage: page }) => {
  await navigateTo(page, 'ADMIN', 'Teachers');
  await expect(page.getByRole('heading', { name: 'Teacher Management' })).toBeVisible();
  await expect(row(page, 'EMP001')).toBeVisible();
});

test('lists four seeded teachers', async ({ adminPage: page }) => {
  for (const code of ['EMP001', 'EMP002', 'EMP003', 'EMP004']) await expect(row(page, code)).toBeVisible();
  await expect(page.getByText('Total teachers: 4', { exact: true })).toBeVisible();
});
test('creates teacher and refreshes list', async ({ adminPage: page }) => {
  await create(page);
  await expect(row(page, 'E2E-001').getByText('ACTIVE', { exact: true })).toBeVisible();
});
test('cancels creation', async ({ adminPage: page }) => {
  await openCreate(page); await fill(page); await button(page, 'Cancel').click();
  await expect(row(page, 'EMP001')).toBeVisible();
  await expect(row(page, 'E2E-001')).toHaveCount(0);
});
test('validates required fields', async ({ adminPage: page }) => {
  await openCreate(page); await button(page, 'Create Teacher').click();
  for (const message of ['Employee code is required', 'First name is required', 'Last name is required', 'Qualification is required', 'Specialization is required'])
    await expect(page.getByText(message, { exact: true })).toBeVisible();
});
for (const [label, value, message] of [
  ['Email Address', 'invalid', 'Enter a valid email'],
  ['Phone Number', '123', 'Enter a valid phone number'],
  ['Employee Code', 'BAD CODE!', 'Invalid employee code'],
]) {
  test(`rejects invalid ${label}`, async ({ adminPage: page }) => {
    await openCreate(page); await fill(page, { [label]: value }); await button(page, 'Create Teacher').click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
  });
}
for (const [label, value] of [['Email Address', 'RAJESH@example.com'], ['Employee Code', 'emp001']]) {
  test(`rejects duplicate ${label}`, async ({ adminPage: page }) => {
    await openCreate(page); await fill(page, { [label]: value }); await button(page, 'Create Teacher').click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('Email or employee code already exists.');
  });
}
test('views teacher details', async ({ adminPage: page }) => {
  await row(page, 'EMP001').getByRole('button', { name: 'View teacher' }).click();
  await expect(page.getByRole('heading', { name: 'Teacher Details' })).toBeVisible();
  await expect(page.getByText('rajesh@example.com', { exact: true })).toBeVisible();
});
test('edits teacher details and refreshes list', async ({ adminPage: page }) => {
  await row(page, 'EMP003').getByRole('button', { name: 'Edit teacher' }).click();
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Amit');
  await page.getByLabel('First Name', { exact: true }).fill('Updated');
  await page.getByLabel('Qualification', { exact: true }).fill('M.Sc');
  await page.getByLabel('Specialization', { exact: true }).fill('Applied Physics');
  await button(page, 'Update Teacher').click();
  await expect(page.getByRole('heading', { name: 'Teacher Details' })).toBeVisible();
  await button(page, 'Back').click();
  await expect(row(page, 'EMP003').getByText('Updated Singh', { exact: true })).toBeVisible();
  await expect(row(page, 'EMP003').getByText('Applied Physics', { exact: true })).toBeVisible();
  await expect(row(page, 'EMP003').getByText('M.Sc', { exact: true })).toBeVisible();
});
test('cancels editing', async ({ adminPage: page }) => {
  await row(page, 'EMP003').getByRole('button', { name: 'Edit teacher' }).click();
  await page.getByLabel('First Name', { exact: true }).fill('Changed');
  await button(page, 'Cancel').click();
  await expect(page.getByRole('heading', { name: 'Amit Singh', exact: true })).toBeVisible();
});
for (const [code, action, status] of [['EMP003','Deactivate teacher','INACTIVE'], ['EMP004','Activate teacher','ACTIVE']]) {
  test(`${action} ${code}`, async ({ adminPage: page }) => {
    await row(page, code).getByRole('button', { name: action, exact: true }).click();
    await button(page, 'Confirm').click();
    await expect(row(page, code).getByText(status, { exact: true })).toBeVisible();
  });
}
test('deletes eligible teacher', async ({ adminPage: page }) => {
  await create(page);
  await row(page, 'E2E-001').getByRole('button', { name: 'Delete teacher' }).click();
  await button(page, 'Confirm').click();
  await expect(page.getByText('Total teachers: 4', { exact: true })).toBeVisible();
  await expect(row(page, 'E2E-001')).toHaveCount(0);
});
test('cancels deletion', async ({ adminPage: page }) => {
  await row(page, 'EMP003').getByRole('button', { name: 'Delete teacher' }).click();
  await button(page, 'Cancel').click();
  await expect(row(page, 'EMP003')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Confirm deletion' })).toHaveCount(0);
});
test('protects teacher with assigned courses', async ({ adminPage: page }) => {
  await row(page, 'EMP001').getByRole('button', { name: 'Delete teacher' }).click();
  await button(page, 'Confirm').click();
  await expect(page.getByText('Cannot delete a teacher with assigned courses.', { exact: true })).toBeVisible();
  await expect(row(page, 'EMP001')).toBeVisible();
});
for (const [query, code] of [['rajesh sharma','EMP001'], ['EMP002','EMP002'], ['amit@example.com','EMP003'], ['English','EMP004'], ['Ph.D','EMP003']]) {
  test(`searches by ${query}`, async ({ adminPage: page }) => {
    await page.getByLabel('Search teachers').fill(query);
    await expect(page.getByText('Total teachers: 1', { exact: true })).toBeVisible();
    await expect(row(page, code)).toBeVisible();
  });
}
test('filters active and inactive teachers', async ({ adminPage: page }) => {
  await page.getByLabel('Teacher status').selectOption('INACTIVE');
  await expect(page.getByText('Total teachers: 1', { exact: true })).toBeVisible();
  await expect(row(page, 'EMP004')).toBeVisible();
  await page.getByLabel('Teacher status').selectOption('ACTIVE');
  await expect(page.getByText('Total teachers: 3', { exact: true })).toBeVisible();
  await expect(row(page, 'EMP004')).toHaveCount(0);
});
test('empty search and recovery', async ({ adminPage: page }) => {
  await page.getByLabel('Search teachers').fill('no-such-faculty-999');
  await expect(page.getByText('No teachers found', { exact: true })).toBeVisible();
  await page.getByLabel('Search teachers').clear();
  await expect(row(page, 'EMP001')).toBeVisible();
});
test('pagination and boundaries', async ({ adminPage: page }) => {
  test.setTimeout(90000);
  for (let i = 1; i <= 7; i++) {
    await create(page, { 'Employee Code': `E2E-P${i}`, 'Email Address': `faculty-p${i}@example.com` });
  }
  await expect(page.getByText('Total teachers: 11', { exact: true })).toBeVisible();
  await expect(button(page, 'Previous')).toBeDisabled();
  await button(page, 'Next').click();
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
  await expect(button(page, 'Next')).toBeDisabled();
  await button(page, 'Previous').click();
  await expect(page.getByText('1 / 2', { exact: true })).toBeVisible();
});
