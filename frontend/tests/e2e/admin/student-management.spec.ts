import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { navigateTo } from '../utils/navigation.helper';

const row = (page: Page, roll: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name: roll, exact: true }) });
async function openCreate(page: Page) {
  await page.getByRole('button', { name: 'Add Student' }).click();
  await expect(page.getByRole('heading', { name: 'Create Student' })).toBeVisible();
}
async function fill(page: Page, email = 'e2e@example.test', roll = 'E2E-001') {
  await page.getByLabel('First Name').fill('Test');
  await page.getByLabel('Last Name').fill('Student');
  await page.getByLabel('Email Address').fill(email);
  await page.getByLabel('Roll Number').fill(roll);
}
async function create(page: Page, roll = 'E2E-001') {
  await openCreate(page);
  await fill(page, `${roll.toLowerCase()}@example.test`, roll);
  await page.getByRole('button', { name: 'Create Student', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Student Details' })).toBeVisible();
}

test.beforeEach(async ({ adminPage }) => {
  await navigateTo(adminPage, 'ADMIN', 'Students');
  await expect(row(adminPage, 'ROLL001')).toBeVisible();
});
test('lists seeded students', async ({ adminPage: p }) => {
  await expect(p.getByRole('heading', { name: 'Student Management' })).toBeVisible();
  for (const roll of ['ROLL001', 'ROLL002', 'ROLL003']) await expect(row(p, roll)).toBeVisible();
});
test('creates student and refreshes list', async ({ adminPage: p }) => {
  await create(p);
  await p.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(row(p, 'E2E-001')).toContainText('ACTIVE');
});
test('cancels creation', async ({ adminPage: p }) => {
  await openCreate(p); await fill(p);
  await p.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(p, 'ROLL001')).toBeVisible();
  await expect(row(p, 'E2E-001')).toHaveCount(0);
});
test('validates required fields', async ({ adminPage: p }) => {
  await openCreate(p); await p.getByRole('button', { name: 'Create Student' }).click();
  for (const label of ['First Name', 'Last Name', 'Email Address', 'Roll Number']) await expect(p.getByLabel(label)).toHaveAttribute('aria-invalid', 'true');
});
for (const [label, value] of [['Email Address', 'invalid'], ['Roll Number', 'bad roll']] as const) {
  test(`rejects invalid ${label}`, async ({ adminPage: p }) => {
    await openCreate(p); await fill(p); await p.getByLabel(label).fill(value);
    await p.getByRole('button', { name: 'Create Student' }).click();
    await expect(p.getByLabel(label)).toHaveAttribute('aria-invalid', 'true');
  });
}
for (const [email, roll, field] of [['rahul@example.com','E2E-001','email'], ['e2e@example.test','ROLL001','roll number']]) {
  test(`rejects duplicate ${field}`, async ({ adminPage: p }) => {
    await openCreate(p); await fill(p,email,roll); await p.getByRole('button', { name: 'Create Student' }).click();
    await expect(p.getByRole('alert').filter({ hasText: 'Email or roll number already exists.' })).toBeVisible();
  });
}
test('views student details', async ({ adminPage: p }) => {
  await row(p,'ROLL001').getByRole('button',{name:'View student'}).click();
  await expect(p.getByRole('heading',{name:'Rahul Sharma'})).toBeVisible();
  await expect(p.getByText('ROLL001',{exact:true})).toBeVisible();
});
test('edits student', async ({ adminPage: p }) => {
  await row(p,'ROLL001').getByRole('button',{name:'Edit student'}).click();
  await expect(p.getByLabel('First Name')).toHaveValue('Rahul');
  await p.getByLabel('First Name').fill('Updated');
  await p.getByRole('button',{name:'Update Student'}).click();
  await expect(p.getByRole('heading',{name:'Updated Sharma'})).toBeVisible();
});
for (const [roll,action,status] of [['ROLL001','Deactivate','INACTIVE'],['ROLL003','Activate','ACTIVE']]) {
  test(`${action} student`, async ({ adminPage:p }) => {
    await row(p,roll).getByRole('button',{name:action,exact:true}).click();
    await p.getByRole('button',{name:'Confirm',exact:true}).click();
    await expect(row(p,roll).getByRole('cell',{name:status,exact:true})).toBeVisible();
  });
}
test('deletes newly created student', async ({adminPage:p}) => {
  await create(p); await p.getByRole('button',{name:'Back',exact:true}).click();
  await row(p,'E2E-001').getByRole('button',{name:'Delete student'}).click();
  await p.getByRole('button',{name:'Confirm',exact:true}).click();
  await expect(p.getByText('Student deleted successfully.',{exact:true})).toBeVisible();
  await expect(row(p,'E2E-001')).toHaveCount(0);
});
test('cancels deletion', async ({adminPage:p}) => {
  await row(p,'ROLL001').getByRole('button',{name:'Delete student'}).click();
  await p.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(row(p,'ROLL001')).toBeVisible();
});
for (const [roll,message] of [['ROLL001','Remove the student profile before deleting the student.'],['ROLL002','Cannot delete a student with existing enrollments.']]) {
  test(`protects dependent records for ${roll}`, async ({adminPage:p}) => {
    await row(p,roll).getByRole('button',{name:'Delete student'}).click();
    await p.getByRole('button',{name:'Confirm',exact:true}).click();
    await expect(p.getByText(message,{exact:true})).toBeVisible();
    await expect(row(p,roll)).toBeVisible();
  });
}
for (const search of ['Rahul Sharma','ROLL001','rahul@example.com']) {
  test(`searches by ${search}`, async ({adminPage:p}) => {
    await p.getByLabel('Search students').fill(search);
    await expect(p.getByText('Total: 1',{exact:true})).toBeVisible();
    await expect(row(p,'ROLL001')).toBeVisible();
    await expect(row(p,'ROLL002')).toHaveCount(0);
  });
}
test('filters inactive students', async ({adminPage:p}) => {
  await p.getByLabel('Student status').selectOption('INACTIVE');
  await expect(p.getByText('Total: 1',{exact:true})).toBeVisible();
  await expect(row(p,'ROLL003')).toBeVisible();
  await expect(row(p,'ROLL001')).toHaveCount(0);
});
test('empty search and recovery', async ({adminPage:p}) => {
  await p.getByLabel('Search students').fill('no-such-student-e2e');
  await expect(p.getByText('No students found',{exact:true})).toBeVisible();
  await p.getByLabel('Search students').clear(); await expect(row(p,'ROLL001')).toBeVisible();
});
test('paginates student records', async ({adminPage:p}) => {
  test.setTimeout(90000);
  for(let i=1;i<=8;i++){ await create(p,`E2E-${i}`); await p.getByRole('button',{name:'Back',exact:true}).click(); }
  await expect(p.getByText('Total: 11',{exact:true})).toBeVisible();
  await expect(p.getByRole('button',{name:'Previous',exact:true})).toBeDisabled();
  await p.getByRole('button',{name:'Next',exact:true}).click();
  await expect(p.getByRole('button',{name:'Next',exact:true})).toBeDisabled();
  await expect(p.getByRole('table',{name:'Student records'}).getByRole('row')).toHaveCount(2);
  await p.getByRole('button',{name:'Previous',exact:true}).click();
  await expect(p.getByRole('table',{name:'Student records'}).getByRole('row')).toHaveCount(11);
});
