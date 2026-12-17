import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES } from '../fixtures/test-data';
import { expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import type { Exam, ExamInput, ExamType, ExamStatus } from '../../../src/features/exams/types/exam.types';
import type { Result } from '../../../src/features/results/types/result.types';

// Fixed browser time makes IST scheduling/transition checks deterministic.
// No modification of host time, real API, or MongoDB is involved.
const BEFORE = new Date('2026-12-17T00:00:00Z');
const DAY = '2026-12-18';
const DURING = new Date('2026-12-18T05:00:00Z'); // 10:30 IST
const END = new Date('2026-12-18T06:30:00Z'); // 12:00 IST
const NAME = 'E2E Data Structures Exam';
const DEFAULT: ExamInput = {
  name: NAME, courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM',
  examDate: DAY, startTime: '10:00', duration: 120,
  totalMarks: 100, passingMarks: 40, description: 'Synthetic exam E2E',
};

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Examination records', exact: true });
const row = (page: Page, name: string) =>
  table(page).getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
const records = (page: Page) =>
  table(page).getByRole('row').filter({ has: button(page, 'View exam') });
const detail = (page: Page, label: string) =>
  page.locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd');
const form = (page: Page) => page.locator('form');
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Confirm Exam Action', exact: true });

async function openExams(page: Page) {
  await navigateTo(page, 'ADMIN', 'Exams');
  await expect(heading(page, 'Exam Management')).toBeVisible();
  await expect(table(page)).toBeVisible();
}

async function openCreate(page: Page) {
  await button(page, 'Create Exam').click();
  await expect(heading(page, 'Create Exam')).toBeVisible();
}

async function fillForm(page: Page, input: Partial<ExamInput> = {}) {
  const data = { ...DEFAULT, ...input };
  await field(page, 'Course').selectOption(data.courseId);
  await field(page, 'Subject').selectOption(data.subjectId);
  await field(page, 'Exam Type').selectOption(data.type);
  await field(page, 'Exam Name').fill(data.name);
  await field(page, 'Exam Date (IST)').fill(data.examDate);
  await field(page, 'Start Time (IST)').fill(data.startTime);
  await field(page, 'Duration (Minutes)').fill(String(data.duration));
  await field(page, 'Total Marks').fill(String(data.totalMarks));
  await field(page, 'Passing Marks').fill(String(data.passingMarks));
  await field(page, 'Description').fill(data.description);
}

async function create(page: Page, input: Partial<ExamInput> = {}) {
  await openCreate(page);
  await fillForm(page, input);
  await button(page, 'Create Exam').click();
  await expect(heading(page, 'Exam Details')).toBeVisible();
  await expect(detail(page, 'Exam Name')).toHaveText(input.name ?? NAME);
  await expect(detail(page, 'Status')).toHaveText('SCHEDULED');
  await button(page, 'Back').click();
  await expect(row(page, input.name ?? NAME)).toBeVisible();
}

async function openEdit(page: Page, name = NAME) {
  await row(page, name).getByRole('button', { name: 'Edit exam', exact: true }).click();
  await expect(heading(page, 'Edit Exam')).toBeVisible();
}

async function action(page: Page, name: string, title: string) {
  await row(page, name).getByRole('button', { name: title, exact: true }).click();
  await expect(dialog(page)).toBeVisible();
}

async function confirm(page: Page) {
  await dialog(page).getByRole('button', { name: 'Confirm', exact: true }).click();
}

async function dismiss(page: Page) {
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
}

async function transition(page: Page, name: string, actionName: string, value: ExamStatus) {
  await action(page, name, actionName);
  await expect(dialog(page)).toContainText(`Apply ${value} to ${name}?`);
  await confirm(page);
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, name).getByRole('cell', { name: value, exact: true })).toBeVisible();
}

async function expectConflict(page: Page, message: string) {
  await expect(form(page).getByRole('alert')).toHaveText(message);
  await expect(form(page)).toBeVisible();
}

async function readExams(page: Page): Promise<Exam[]> {
  return page.evaluate(async () => {
    const path = '/src/mocks/exam.repository.ts';
    const { examRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(examRepository.exams);
  });
}

function seedExam(id: string, overrides: Partial<Exam> = {}): Exam {
  return {
    ...DEFAULT, id, name: id, status: 'SCHEDULED',
    createdAt: BEFORE.toISOString(), updatedAt: BEFORE.toISOString(),
    ...overrides,
  };
}

async function seedExams(page: Page, exams: Exam[]) {
  await page.evaluate(async records => {
    const path = '/src/mocks/exam.repository.ts';
    const { examRepository } = await import(/* @vite-ignore */ path);
    examRepository.exams.push(...records);
  }, exams);
}

// The fixture already authenticated normally. When testing a clock jump,
// preserve that demo session so the 30-minute mock expiry doesn't invalidate
// an unrelated exam test. The actual role-access tests do not use this helper.
async function setExamTime(page: Page, now: Date) {
  await page.evaluate(async expiry => {
    const path = '/src/stores/auth.store.ts';
    const { useAuthStore } = await import(/* @vite-ignore */ path);
    const state = useAuthStore.getState();
    if (state.status !== 'authenticated' || state.user?.role !== 'ADMIN') {
      throw new Error('Expected an authenticated demo admin fixture.');
    }
    useAuthStore.setState({ expiresAt: Math.max(state.expiresAt ?? 0, expiry) });
  }, now.getTime() + 30 * 60_000);
  await page.clock.setFixedTime(now);
}

async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}

test.describe('Exam management (development mocks)', () => {
  test.beforeEach(async ({ adminPage: page }) => {
    await setExamTime(page, BEFORE);
    await openExams(page);
  });

  test('shows an empty examination list with disabled pagination', async ({ adminPage: page }) => {
    await expect(heading(page, 'No exams found.')).toBeVisible();
    await expect(page.getByText('Total: 0', { exact: true })).toBeVisible();
    await expect(records(page)).toHaveCount(0);
    await expect(button(page, 'Previous')).toBeDisabled();
    await expect(button(page, 'Next')).toBeDisabled();
  });

  test('displays default exam form values and dependent active subjects', async ({ adminPage: page }) => {
    await openCreate(page);
    await expect(field(page, 'Exam Type')).toHaveValue('MIDTERM');
    await expect(field(page, 'Exam Date (IST)')).toHaveValue('2026-12-17');
    await expect(field(page, 'Start Time (IST)')).toHaveValue('10:00');
    await expect(field(page, 'Duration (Minutes)')).toHaveValue('120');
    await expect(field(page, 'Total Marks')).toHaveValue('100');
    await expect(field(page, 'Passing Marks')).toHaveValue('40');
    await expect(field(page, 'Subject')).toBeDisabled();
    await field(page, 'Course').selectOption('CR001');
    await expect(field(page, 'Subject').locator('option[value="SB001"]')).toHaveText('Data Structures');
    await expect(field(page, 'Subject').locator('option[value="SB003"]')).toHaveCount(0);
    await field(page, 'Subject').selectOption('SB001');
    await field(page, 'Course').selectOption('CR002');
    await expect(field(page, 'Subject')).toHaveValue('');
    await expect(field(page, 'Subject').locator('option[value="SB003"]')).toHaveText('React.js');
    await expect(field(page, 'Subject').locator('option[value="SB001"]')).toHaveCount(0);
  });

  for (const type of ['MIDTERM', 'FINAL', 'UNIT_TEST', 'PRACTICAL'] as ExamType[]) {
    test(`creates a ${type} examination and verifies the stored schedule`, async ({ adminPage: page }) => {
      await create(page, { type });
      await expect(row(page, NAME)).toContainText(type.replaceAll('_', ' '));
      await expect(row(page, NAME)).toContainText('Data Structures');
      await expect(row(page, NAME)).toContainText(DAY);
      await expect(row(page, NAME)).toContainText('10:00 · 120 min');
      await expect(row(page, NAME)).toContainText('Total: 100');
      const data = await readExams(page);
      expect(data).toHaveLength(1);
      expect(data[0]).toMatchObject({ ...DEFAULT, type, status: 'SCHEDULED' });
    });
  }

  test('views full details and reopens the saved exam after SPA navigation', async ({ adminPage: page }) => {
    await create(page);
    await navigateTo(page, 'ADMIN', 'Dashboard');
    await openExams(page);
    await row(page, NAME).getByRole('button', { name: 'View exam', exact: true }).click();
    await expect(heading(page, 'Exam Details')).toBeVisible();
    for (const [label, value] of Object.entries({
      'Exam Name': NAME, Course: 'Computer Science', Subject: 'Data Structures',
      'Exam Type': 'MIDTERM', 'Exam Date': DAY, 'Start Time (IST)': '10:00',
      Duration: '120 minutes', 'Total Marks': '100', 'Passing Marks': '40',
      Status: 'SCHEDULED', Description: DEFAULT.description,
    })) {
      await expect(detail(page, label)).toHaveText(value);
    }
    await button(page, 'Back').click();
    await expect(row(page, NAME)).toBeVisible();
  });

  test('cancels creation without writing an exam', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillForm(page);
    await button(page, 'Cancel').click();
    await expect(heading(page, 'No exams found.')).toBeVisible();
    expect(await readExams(page)).toHaveLength(0);
  });

  test('validates required name, course and subject', async ({ adminPage: page }) => {
    await openCreate(page);
    await button(page, 'Create Exam').click();
    await expect(page.getByText('Exam name is required.', { exact: true })).toBeVisible();
    await expect(page.getByText('Select a course.', { exact: true })).toBeVisible();
    await field(page, 'Course').selectOption('CR001');
    await button(page, 'Create Exam').click();
    await expect(page.getByText('Select a subject.', { exact: true })).toBeVisible();
    expect(await readExams(page)).toHaveLength(0);
  });

  test('rejects a date in the past', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillForm(page, { examDate: '2026-12-16' });
    await button(page, 'Create Exam').click();
    await expect(page.getByText('Exam must be scheduled in the future.', { exact: true })).toBeVisible();
    expect(await readExams(page)).toHaveLength(0);
  });

  test('rejects a past start time on the current IST date', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillForm(page, { examDate: '2026-12-17', startTime: '05:29' });
    await button(page, 'Create Exam').click();
    await expect(page.getByText('Exam must be scheduled in the future.', { exact: true })).toBeVisible();
    expect(await readExams(page)).toHaveLength(0);
  });

  test('rejects missing time and date', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillForm(page);
    await field(page, 'Start Time (IST)').clear();
    await field(page, 'Exam Date (IST)').clear();
    await button(page, 'Create Exam').click();
    await expect(field(page, 'Start Time (IST)')).toHaveAttribute('aria-invalid', 'true');
    await expect(field(page, 'Exam Date (IST)')).toHaveAttribute('aria-invalid', 'true');
    expect(await readExams(page)).toHaveLength(0);
  });

  for (const [label, value] of [
    ['Duration (Minutes)', '0'], ['Duration (Minutes)', '481'], ['Duration (Minutes)', '1.5'],
    ['Total Marks', '0'], ['Total Marks', '1001'], ['Passing Marks', '0'],
  ] as const) {
    test(`rejects invalid ${label}: ${value}`, async ({ adminPage: page }) => {
      await openCreate(page);
      await fillForm(page);
      await field(page, label).fill(value);
      await button(page, 'Create Exam').click();
      await expect(field(page, label)).toHaveAttribute('aria-invalid', 'true');
      expect(await readExams(page)).toHaveLength(0);
    });
  }

  test('rejects passing marks greater than total marks', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillForm(page, { totalMarks: 100, passingMarks: 101 });
    await button(page, 'Create Exam').click();
    await expect(page.getByText('Passing marks cannot exceed total marks.', { exact: true })).toBeVisible();
    expect(await readExams(page)).toHaveLength(0);
  });

  test('accepts equal passing and total marks and maximum permitted duration', async ({ adminPage: page }) => {
    await create(page, { duration: 480, totalMarks: 1000, passingMarks: 1000 });
    expect((await readExams(page))[0]).toMatchObject({ duration: 480, totalMarks: 1000, passingMarks: 1000 });
  });

  test('rejects an overlong name and description', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillForm(page, { name: 'x'.repeat(151), description: 'x'.repeat(1001) });
    await button(page, 'Create Exam').click();
    await expect(field(page, 'Exam Name')).toHaveAttribute('aria-invalid', 'true');
    await expect(field(page, 'Description').locator('..').locator('p')).toBeVisible();
    expect(await readExams(page)).toHaveLength(0);
  });

  test('edits a scheduled exam without conflicting with itself', async ({ adminPage: page }) => {
    await create(page);
    const original = (await readExams(page))[0];
    await openEdit(page);
    await expect(field(page, 'Exam Name')).toHaveValue(NAME);
    await expect(field(page, 'Subject')).toHaveValue('SB001');
    await field(page, 'Exam Name').fill('Updated E2E Exam');
    await field(page, 'Passing Marks').fill('45');
    await field(page, 'Description').fill('Edited description');
    await button(page, 'Update Exam').click();
    await expect(heading(page, 'Exam Details')).toBeVisible();
    await expect(detail(page, 'Exam Name')).toHaveText('Updated E2E Exam');
    await expect(detail(page, 'Passing Marks')).toHaveText('45');
    await button(page, 'Back').click();
    await expect(row(page, 'Updated E2E Exam')).toBeVisible();
    const data = await readExams(page);
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ id: original.id, name: 'Updated E2E Exam', passingMarks: 45, startTime: DEFAULT.startTime });
  });

  test('cancels editing and retains the original record', async ({ adminPage: page }) => {
    await create(page);
    await openEdit(page);
    await field(page, 'Exam Name').fill('Unsaved change');
    await button(page, 'Cancel').click();
    await expect(row(page, NAME)).toBeVisible();
    expect((await readExams(page))[0].name).toBe(NAME);
  });

  test('rejects overlapping exam schedules for the same subject', async ({ adminPage: page }) => {
    await create(page);
    await openCreate(page);
    await fillForm(page, { name: 'Overlapping Exam', startTime: '11:30' });
    await button(page, 'Create Exam').click();
    await expectConflict(page, 'Another examination overlaps this schedule.');
    expect(await readExams(page)).toHaveLength(1);
  });

  test('allows back-to-back exams and simultaneous exams for different subjects', async ({ adminPage: page }) => {
    await create(page);
    await create(page, { name: 'Adjacent Exam', startTime: '12:00' });
    await create(page, { name: 'Different Subject Exam', subjectId: 'SB002' });
    await expect(records(page)).toHaveCount(3);
    expect(await readExams(page)).toHaveLength(3);
  });

  test('rejects an edit that overlaps another exam without modifying the record', async ({ adminPage: page }) => {
    await create(page);
    await create(page, { name: 'Later Exam', startTime: '13:00' });
    await openEdit(page, 'Later Exam');
    await field(page, 'Start Time (IST)').fill('11:00');
    await button(page, 'Update Exam').click();
    await expectConflict(page, 'Another examination overlaps this schedule.');
    expect((await readExams(page)).find(item => item.name === 'Later Exam')?.startTime).toBe('13:00');
  });

  test('cancels scheduled exam and allows its previous time slot to be reused', async ({ adminPage: page }) => {
    await create(page);
    await transition(page, NAME, 'Cancel', 'CANCELLED');
    await expect(row(page, NAME).getByRole('button', { name: 'Edit exam', exact: true })).toBeDisabled();
    await expect(row(page, NAME).getByRole('button', { name: 'Start', exact: true })).toHaveCount(0);
    await create(page, { name: 'Replacement Exam' });
    expect(await readExams(page)).toHaveLength(2);
  });

  test('dismisses cancellation without changing status', async ({ adminPage: page }) => {
    await create(page);
    await action(page, NAME, 'Cancel');
    await dismiss(page);
    await expect(row(page, NAME).getByRole('cell', { name: 'SCHEDULED', exact: true })).toBeVisible();
  });

  for (const [label, now] of [
    ['before start', BEFORE],
    ['at the end boundary', END],
  ] as const) {
    test(`rejects starting an exam ${label}`, async ({ adminPage: page }) => {
      await create(page);
      await setExamTime(page, now);
      await action(page, NAME, 'Start');
      await confirm(page);
      await expect(dialog(page).getByRole('alert')).toHaveText('Operation failed. Please try again.');
      await expect(page.getByText('Exam can only start during its scheduled time.', { exact: true })).toBeVisible();
      await dismiss(page);
      await expect(row(page, NAME).getByRole('cell', { name: 'SCHEDULED', exact: true })).toBeVisible();
    });
  }

  test('starts at the scheduled instant, blocks early completion, and completes at the exact end', async ({ adminPage: page }) => {
    await create(page);
    await setExamTime(page, new Date('2026-12-18T04:30:00Z'));
    await transition(page, NAME, 'Start', 'ONGOING');
    await expect(row(page, NAME).getByRole('button', { name: 'Edit exam', exact: true })).toBeDisabled();
    await expect(row(page, NAME).getByRole('button', { name: 'Delete exam', exact: true })).toBeDisabled();
    await expect(row(page, NAME).getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0);
    await setExamTime(page, DURING);
    await action(page, NAME, 'Complete');
    await confirm(page);
    await expect(dialog(page).getByRole('alert')).toHaveText('Operation failed. Please try again.');
    await expect(page.getByText('Exam duration has not finished.', { exact: true })).toBeVisible();
    await dismiss(page);
    await setExamTime(page, END);
    await transition(page, NAME, 'Complete', 'COMPLETED');
    await expect(row(page, NAME).getByRole('button', { name: 'Edit exam', exact: true })).toBeDisabled();
    await expect(row(page, NAME).getByRole('button', { name: 'Delete exam', exact: true })).toBeDisabled();
    await expect(row(page, NAME).getByRole('button', { name: 'Complete', exact: true })).toHaveCount(0);
    expect((await readExams(page))[0].status).toBe('COMPLETED');
    await row(page, NAME).getByRole('button', { name: 'View exam', exact: true }).click();
    await expect(detail(page, 'Status')).toHaveText('COMPLETED');
    await expect(button(page, 'Edit Exam')).toBeDisabled();
  });

  for (const cancelled of [false, true]) {
    test(`deletes a ${cancelled ? 'cancelled' : 'scheduled'} exam and refreshes the list`, async ({ adminPage: page }) => {
      await create(page);
      if (cancelled) await transition(page, NAME, 'Cancel', 'CANCELLED');
      await action(page, NAME, 'Delete exam');
      await confirm(page);
      await expect(dialog(page)).toHaveCount(0);
      await expect(heading(page, 'No exams found.')).toBeVisible();
      expect(await readExams(page)).toHaveLength(0);
    });
  }

  test('dismisses deletion and keeps the record', async ({ adminPage: page }) => {
    await create(page);
    await action(page, NAME, 'Delete exam');
    await dismiss(page);
    await expect(row(page, NAME)).toBeVisible();
    expect(await readExams(page)).toHaveLength(1);
  });
});

const sample = [
  seedExam('Structures Final', { status: 'COMPLETED', type: 'FINAL', examDate: '2026-12-16', startTime: '14:00' }),
  seedExam('React Practical', { courseId: 'CR002', subjectId: 'SB003', type: 'PRACTICAL', status: 'ONGOING', examDate: '2026-12-17', startTime: '05:00' }),
  seedExam('Structures Midterm', { startTime: '09:00', duration: 60 }),
  seedExam('Algorithms Final', { subjectId: 'SB002', status: 'CANCELLED', type: 'FINAL', startTime: '10:00' }),
];

test.describe('Exam filters and pagination', () => {
  test.beforeEach(async ({ adminPage: page }) => {
    await setExamTime(page, BEFORE);
    await seedExams(page, sample);
    await openExams(page);
  });

  test('orders records chronologically and shows correct totals', async ({ adminPage: page }) => {
    await expect(records(page)).toHaveCount(4);
    for (const [i, item] of sample.entries()) {
      await expect(records(page).nth(i)).toContainText(item.name);
    }
    await expect(page.getByText('Total: 4', { exact: true })).toBeVisible();
  });

  for (const [query, expected] of [
    ['  midterm  ', ['Structures Midterm']],
    ['computer science', ['Structures Midterm', 'Algorithms Final', 'Structures Final']],
    ['react.js', ['React Practical']],
  ] as const) {
    test(`searches by ${query.trim()}`, async ({ adminPage: page }) => {
      await field(page, 'Search exams').fill(query);
      await expect(records(page)).toHaveCount(expected.length);
      for (const name of expected) await expect(row(page, name)).toBeVisible();
    });
  }

  test('recovers from no search results', async ({ adminPage: page }) => {
    await field(page, 'Search exams').fill('No match E2E');
    await expect(heading(page, 'No exams found.')).toBeVisible();
    await field(page, 'Search exams').clear();
    await expect(records(page)).toHaveCount(4);
  });

  test('combines course and subject filters and resets subject on course change', async ({ adminPage: page }) => {
    await field(page, 'Filter by course').selectOption('CR001');
    await expect(records(page)).toHaveCount(3);
    await field(page, 'Filter by subject').selectOption('SB001');
    await expect(records(page)).toHaveCount(2);
    await expect(row(page, 'Structures Final')).toBeVisible();
    await field(page, 'Filter by course').selectOption('CR002');
    await expect(field(page, 'Filter by subject')).toHaveValue('');
    await expect(records(page)).toHaveCount(1);
    await expect(row(page, 'React Practical')).toBeVisible();
  });

  test('filters all four statuses and returns to all records', async ({ adminPage: page }) => {
    for (const item of sample) {
      await field(page, 'Filter by status').selectOption(item.status);
      await expect(records(page)).toHaveCount(1);
      await expect(row(page, item.name)).toBeVisible();
    }
    await field(page, 'Filter by status').selectOption('ALL');
    await expect(records(page)).toHaveCount(4);
  });
});

test('paginates 11 exams and resets page on filter change', async ({ adminPage: page }) => {
  await setExamTime(page, BEFORE);
  const exams = Array.from({ length: 11 }, (_, i) => seedExam(`Pagination Exam ${i + 1}`, {
    examDate: `2026-12-${18 + i}`,
    status: i === 10 ? 'CANCELLED' : 'SCHEDULED',
  }));
  await seedExams(page, exams);
  await openExams(page);
  await expect(page.getByText('Total: 11', { exact: true })).toBeVisible();
  await expect(records(page)).toHaveCount(10);
  await expect(button(page, 'Previous')).toBeDisabled();
  await button(page, 'Next').click();
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
  await expect(row(page, 'Pagination Exam 11')).toBeVisible();
  await expect(records(page)).toHaveCount(1);
  await expect(button(page, 'Next')).toBeDisabled();
  await button(page, 'Previous').click();
  await expect(records(page)).toHaveCount(10);
  await button(page, 'Next').click();
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
  await field(page, 'Filter by status').selectOption('SCHEDULED');
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible();
  await expect(records(page)).toHaveCount(10);
});

test('excludes inactive courses and subjects from exam options', async ({ adminPage: page }) => {
  await setExamTime(page, BEFORE);
  await page.evaluate(async () => {
    const path = '/src/mocks/academic.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ path);
    academicRepository.courses.find((item: { id: string }) => item.id === 'CR003').status = 'INACTIVE';
    academicRepository.subjects.find((item: { id: string }) => item.id === 'SB002').status = 'INACTIVE';
  });
  await openExams(page);
  await openCreate(page);
  await expect(field(page, 'Course').locator('option[value="CR003"]')).toHaveCount(0);
  await field(page, 'Course').selectOption('CR001');
  await expect(field(page, 'Subject').locator('option[value="SB001"]')).toHaveCount(1);
  await expect(field(page, 'Subject').locator('option[value="SB002"]')).toHaveCount(0);
});

test('rejects starting an exam if its subject becomes inactive after scheduling', async ({ adminPage: page }) => {
  await setExamTime(page, BEFORE);
  await openExams(page);
  await create(page);
  await page.evaluate(async () => {
    const path = '/src/mocks/academic.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ path);
    academicRepository.subjects.find((item: { id: string }) => item.id === 'SB001').status = 'INACTIVE';
  });
  await setExamTime(page, DURING);
  await action(page, NAME, 'Start');
  await confirm(page);
  await expect(page.getByText('Course and subject must be active.', { exact: true })).toBeVisible();
  await dismiss(page);
  expect((await readExams(page))[0].status).toBe('SCHEDULED');
});

test('protects an exam with legacy linked results from deletion', async ({ adminPage: page }) => {
  await setExamTime(page, BEFORE);
  // Deliberately simulate a legacy inconsistent record to exercise the
  // service's independent result-dependency guard, not normal result creation.
  const exam = seedExam('legacy-exam', { status: 'CANCELLED' });
  const result: Result = {
    id: 'legacy-result', studentId: 'ST001', examId: exam.id, enrollmentId: 'EN001',
    marksObtained: 80, totalMarks: 100, passingMarks: 40, remarks: '',
    percentage: 80, grade: 'A', status: 'PASS',
    createdAt: BEFORE.toISOString(), updatedAt: BEFORE.toISOString(),
  };
  await seedExams(page, [exam]);
  await page.evaluate(async record => {
    const path = '/src/mocks/result.repository.ts';
    const { resultRepository } = await import(/* @vite-ignore */ path);
    resultRepository.results.push(record);
  }, result);
  await openExams(page);
  await action(page, exam.name, 'Delete exam');
  await confirm(page);
  await expect(page.getByText('Cannot delete an exam with existing results.', { exact: true })).toBeVisible();
  await dismiss(page);
  await expect(row(page, exam.name)).toBeVisible();
  expect(await readExams(page)).toHaveLength(1);
});

// Inject local mock failures only in the isolated browser context.
async function failOnce(page: Page, method: 'getOptions' | 'getExams' | 'getExam') {
  await page.evaluate(async name => {
    const path = '/src/features/exams/services/exam.service.ts';
    const { examService } = await import(/* @vite-ignore */ path);
    const original = examService[name].bind(examService);
    examService[name] = async () => {
      examService[name] = original;
      throw new Error(`Synthetic ${name} failure`);
    };
  }, method);
}

for (const [method, errorText] of [
  ['getOptions', 'Exam options unavailable'],
  ['getExams', 'Unable to load exams'],
] as const) {
  test(`recovers from ${method} failure using Try Again`, async ({ adminPage: page }) => {
    await setExamTime(page, BEFORE);
    await failOnce(page, method);
    await navigateTo(page, 'ADMIN', 'Exams');
    const error = page.getByRole('alert').filter({ hasText: errorText });
    await expect(error).toBeVisible();
    await error.getByRole('button', { name: 'Try Again', exact: true }).click();
    await expect(heading(page, 'Exam Management')).toBeVisible();
    await expect(table(page)).toBeVisible();
  });
}

test('recovers from exam details load failure via Try Again', async ({ adminPage: page }) => {
  await setExamTime(page, BEFORE);
  await seedExams(page, [seedExam(NAME)]);
  await failOnce(page, 'getExam');
  await openExams(page);
  await row(page, NAME).getByRole('button', { name: 'View exam', exact: true }).click();
  const error = page.getByRole('alert').filter({ hasText: 'Exam unavailable' });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(detail(page, 'Exam Name')).toHaveText(NAME);
});

test('redirects anonymous access to admin exams', async ({ page }) => {
  await page.goto(ROUTES.ADMIN.EXAMS);
  await expectLoginPage(page);
});

test('denies TEACHER access to admin exams', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.EXAMS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});

test('denies STUDENT access to admin exams', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.EXAMS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});
