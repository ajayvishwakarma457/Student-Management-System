import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { navigateTo } from '../utils/navigation.helper';

const entity = 'Subject';
const kind = 'subjects';
const parentLabel = 'Select Course';
const parent = 'CR001';
const seed = 'Data Structures';
const seedCode = 'DS101';
const other = 'RE101';
const code = 'E2E-101';
const name = 'E2E Academic Record';
const row = (page: Page, value: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name: value, exact: true }) });
const heading = (page: Page, title: string) => page.getByRole('heading', { name: title, exact: true });
const button = (page: Page, title: string) => page.getByRole('button', { name: title, exact: true });

async function openCreate(page: Page) {
  await button(page, `Add ${entity}`).click();
  await expect(heading(page, `Create ${entity}`)).toBeVisible();
}
async function fill(page: Page, recordCode = code, recordName = name) {
  await page.getByLabel(`${entity} Code`).fill(recordCode);
  await page.getByLabel(`${entity} Name`).fill(recordName);
  await page.getByLabel(parentLabel).selectOption(parent);
  await page.getByLabel('Description').fill('Synthetic E2E record');
  await page.getByLabel('Credits').fill('4');
}
async function create(page: Page, recordCode = code, recordName = name) {
  await openCreate(page);
  await fill(page, recordCode, recordName);
  await button(page, `Create ${entity}`).click();
  await expect(heading(page, `${entity} Details`)).toBeVisible();
  await button(page, 'Back').click();
  await expect(row(page, recordCode)).toBeVisible();
}
async function action(page: Page, recordCode: string, title: string) {
  await row(page, recordCode).getByRole('button', { name: title, exact: true }).click();
}
test.beforeEach(async ({ adminPage: page }) => {
  await navigateTo(page, 'ADMIN', 'Subjects');
  await expect(heading(page, `${entity} Management`)).toBeVisible();
  await expect(row(page, seedCode)).toBeVisible();
});
test('lists seeded records', async ({ adminPage: page }) => {
  await expect(row(page, seedCode)).toContainText(seed);
  await expect(row(page, other)).toBeVisible();
});
test('creates a record and refreshes the list', async ({ adminPage: page }) => {
  await create(page);
  await expect(row(page, code)).toContainText(name);
  await expect(row(page, code).getByRole('cell', { name: 'ACTIVE', exact: true })).toBeVisible();
});
test('cancels creation', async ({ adminPage: page }) => {
  await openCreate(page);
  await fill(page);
  await button(page, 'Cancel').click();
  await expect(heading(page, `${entity} Management`)).toBeVisible();
  await expect(row(page, code)).toHaveCount(0);
});
test('validates required fields', async ({ adminPage: page }) => {
  await openCreate(page);
  await button(page, `Create ${entity}`).click();
  for (const message of ['Code is required', 'Name is required', 'Select a related record']) {
    await expect(page.getByText(message, { exact: true })).toBeVisible();
  }
});
test('rejects invalid code', async ({ adminPage: page }) => {
  await openCreate(page);
  await fill(page, 'BAD CODE');
  await button(page, `Create ${entity}`).click();
  await expect(page.getByText('Invalid code', { exact: true })).toBeVisible();
});
test('rejects duplicate code', async ({ adminPage: page }) => {
  await openCreate(page);
  await fill(page, seedCode.toLowerCase());
  await button(page, `Create ${entity}`).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Code already exists.');
});
test('views details', async ({ adminPage: page }) => {
  await action(page, seedCode, `View ${entity}`);
  await expect(heading(page, `${entity} Details`)).toBeVisible();
  await expect(page.locator('dd').filter({ hasText: seedCode })).toBeVisible();
});
test('edits name and parent', async ({ adminPage: page }) => {
  await create(page);
  await action(page, code, `Edit ${entity}`);
  await page.getByLabel(`${entity} Name`).fill('Updated Academic Record');
  await page.getByLabel(parentLabel).selectOption('CR002');
  await button(page, `Update ${entity}`).click();
  await expect(heading(page, `${entity} Details`)).toBeVisible();
  await expect(page.locator('dd').filter({ hasText: 'Updated Academic Record' })).toBeVisible();
  await expect(page.locator('dd').filter({ hasText: 'Web Development' })).toBeVisible();
  await button(page, 'Back').click();
  await expect(row(page, code)).toContainText('Updated Academic Record');
});
test('cancels editing', async ({ adminPage: page }) => {
  await action(page, seedCode, `Edit ${entity}`);
  await page.getByLabel(`${entity} Name`).fill('Unsaved Change');
  await button(page, 'Cancel').click();
  await expect(row(page, seedCode)).toContainText(seed);
});
test('deactivates and reactivates a record', async ({ adminPage: page }) => {
  await create(page);
  await action(page, code, 'Deactivate');
  await button(page, 'Confirm').click();
  await expect(row(page, code).getByRole('cell', { name: 'INACTIVE', exact: true })).toBeVisible();
  await action(page, code, 'Activate');
  await button(page, 'Confirm').click();
  await expect(row(page, code).getByRole('cell', { name: 'ACTIVE', exact: true })).toBeVisible();
});
test('deletes an eligible record', async ({ adminPage: page }) => {
  await create(page);
  await action(page, code, `Delete ${entity}`);
  await button(page, 'Confirm').click();
  await expect(heading(page, 'Confirm deletion')).toHaveCount(0);
  await expect(row(page, code)).toHaveCount(0);
});
test('cancels deletion', async ({ adminPage: page }) => {
  await create(page);
  await action(page, code, `Delete ${entity}`);
  await button(page, 'Cancel').click();
  await expect(row(page, code)).toBeVisible();
});
for (const term of [seed, seedCode.toLowerCase(), 'Fundamental data structures']) {
  test(`searches by ${term}`, async ({ adminPage: page }) => {
    await page.getByLabel(`Search ${kind}`).fill(term);
    await expect(row(page, seedCode)).toBeVisible();
    await expect(row(page, other)).toHaveCount(0);
  });
}
test('filters by status', async ({ adminPage: page }) => {
  await create(page);
  await action(page, code, 'Deactivate');
  await button(page, 'Confirm').click();
  await expect(row(page, code).getByRole('cell', { name: 'INACTIVE', exact: true })).toBeVisible();
  await page.getByLabel('Filter by status').selectOption('INACTIVE');
  await expect(row(page, code)).toBeVisible();
  await expect(row(page, seedCode)).toHaveCount(0);
});
test('recovers from empty search', async ({ adminPage: page }) => {
  await page.getByLabel(`Search ${kind}`).fill('no-match-e2e-999');
  await expect(page.getByText(`No ${kind} found`, { exact: true })).toBeVisible();
  await page.getByLabel(`Search ${kind}`).clear();
  await expect(row(page, seedCode)).toBeVisible();
});
test('paginates records', async ({ adminPage: page }) => {
  test.setTimeout(120_000);
  for (let i = 1; i <= 7; i++) await create(page, `PAGE-${i}`, `Pagination Record ${i}`);
  await expect(button(page, 'Previous')).toBeDisabled();
  await button(page, 'Next').click();
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
  await expect(button(page, 'Next')).toBeDisabled();
  await button(page, 'Previous').click();
  await expect(page.getByText('1 / 2', { exact: true })).toBeVisible();
});
test('rejects credits outside allowed range', async ({ adminPage: page }) => {
  await openCreate(page);
  await fill(page);
  await page.getByLabel('Credits').fill('21');
  await button(page, 'Create Subject').click();
  await expect(heading(page, 'Create Subject')).toBeVisible();
  await expect(page.locator('form p.text-danger')).toBeVisible();
});
test('excludes inactive courses from assignment', async ({ adminPage: page }) => {
  await navigateTo(page, 'ADMIN', 'Courses');
  await expect(heading(page, 'Course Management')).toBeVisible();
  await row(page, 'MA101').getByRole('button', { name: 'Deactivate', exact: true }).click();
  await button(page, 'Confirm').click();
  await expect(row(page, 'MA101').getByRole('cell', { name: 'INACTIVE', exact: true })).toBeVisible();
  await navigateTo(page, 'ADMIN', 'Subjects');
  await openCreate(page);
  await expect(page.getByLabel(parentLabel).locator('option[value="CR003"]')).toHaveCount(0);
});
