import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES } from '../fixtures/test-data';
import { expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import type { Course } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Exam } from '../../../src/features/exams/types/exam.types';
import type { Result } from '../../../src/features/results/types/result.types';

// This suite exercises the development-only in-memory frontend.
// It never sends requests to MongoDB Atlas or the real backend.
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const CS = 'Computer Science';
const WEB = 'Web Development';
const MATH = 'Mathematics';
const SEED_DATE = '2026-12-01';
const NEW_NOTES = 'Synthetic enrollment E2E record';

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const table = (page: Page) =>
  page.getByRole('table', { name: 'Enrollment records', exact: true });
const row = (page: Page, student: string, course: string) =>
  table(page).getByRole('row')
    .filter({ has: page.getByText(student, { exact: true }) })
    .filter({ has: page.getByText(course, { exact: true }) });
const records = (page: Page) =>
  table(page).getByRole('row').filter({
    has: button(page, 'View enrollment'),
  });
const detail = (page: Page, label: string) =>
  page.locator('dl > div')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator('dd');

async function openEnrollments(page: Page) {
  await navigateTo(page, 'ADMIN', 'Enrollments');
  await expect(heading(page, 'Enrollment Management')).toBeVisible();
  await expect(table(page)).toBeVisible();
}

async function openCreate(page: Page) {
  await button(page, 'Enroll Student').click();
  await expect(heading(page, 'Create Enrollment')).toBeVisible();
}

async function fillCreate(page: Page, studentId = 'ST002', courseId = 'CR003') {
  await page.getByLabel('Select Student', { exact: true }).selectOption(studentId);
  await page.getByLabel('Select Course', { exact: true }).selectOption(courseId);
  await page.getByLabel('Enrollment Date', { exact: true }).fill(SEED_DATE);
  await page.getByLabel('Notes', { exact: true }).fill(NEW_NOTES);
}

async function createEnrollment(page: Page) {
  await openCreate(page);
  await fillCreate(page);
  await button(page, 'Create Enrollment').click();
  await expect(heading(page, 'Enrollment Details')).toBeVisible();
  await expect(detail(page, 'Student')).toHaveText(PRIYA);
  await expect(detail(page, 'Course')).toHaveText(MATH);
  await expect(detail(page, 'Status')).toHaveText('ACTIVE');
  await expect(detail(page, 'Notes')).toHaveText(NEW_NOTES);
  await button(page, 'Back').click();
  await expect(row(page, PRIYA, MATH)).toBeVisible();
}

async function action(page: Page, student: string, course: string, name: string) {
  const target = row(page, student, course);
  await expect(target).toHaveCount(1);
  await target.getByRole('button', { name, exact: true }).click();
}

async function confirm(page: Page, title: string) {
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  return dialog;
}

async function dismiss(page: Page, title: string) {
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

// Preserve the in-memory session (as in role-based-access.spec.ts).
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}

function nextDate(isoDate: string) {
  const date = new Date(isoDate + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

// Synthetic fixture setup only: the actual attendance write happens through the UI.
async function saveAttendanceForRahul(page: Page) {
  await navigateTo(page, 'ADMIN', 'Attendance');
  await expect(heading(page, 'Attendance Management')).toBeVisible();
  await page.getByLabel('Course', { exact: true }).selectOption('CR001');
  await page.getByLabel('Subject', { exact: true }).selectOption('SB001');
  await page.getByLabel('Attendance Date', { exact: true }).fill(SEED_DATE);
  await button(page, 'Load Students').click();
  await page.getByLabel('Attendance for Rahul Sharma', { exact: true }).selectOption('PRESENT');
  await button(page, 'Save Attendance').click();
  const attendanceRow = page.getByRole('table', { name: 'Daily attendance', exact: true })
    .getByRole('row').filter({ has: page.getByText(RAHUL, { exact: true }) });
  await expect(attendanceRow.getByRole('cell', { name: 'Saved', exact: true })).toBeVisible();
  await openEnrollments(page);
}

test.describe('Enrollment management (development mocks)', () => {
  test.beforeEach(async ({ adminPage: page }) => {
    await openEnrollments(page);
    await expect(row(page, PRIYA, CS)).toBeVisible();
  });

  test('lists all three seeded enrollments with identifying information', async ({ adminPage: page }) => {
    await expect(records(page)).toHaveCount(3);
    await expect(row(page, RAHUL, CS)).toContainText('ROLL001');
    await expect(row(page, RAHUL, WEB)).toContainText('WD101');
    await expect(row(page, PRIYA, CS)).toContainText(SEED_DATE);
    await expect(page.getByText('Total: 3', { exact: true })).toBeVisible();
  });

  test('creates an enrollment and retains it across SPA navigation', async ({ adminPage: page }) => {
    await createEnrollment(page);
    await expect(page.getByText('Total: 4', { exact: true })).toBeVisible();
    await navigateTo(page, 'ADMIN', 'Dashboard');
    await openEnrollments(page);
    await action(page, PRIYA, MATH, 'View enrollment');
    await expect(heading(page, 'Enrollment Details')).toBeVisible();
    await expect(detail(page, 'Notes')).toHaveText(NEW_NOTES);
    await expect(detail(page, 'Enrollment Date')).toHaveText(SEED_DATE);
  });

  test('cancels creation without adding a record', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillCreate(page);
    await button(page, 'Cancel').click();
    await expect(heading(page, 'Enrollment Management')).toBeVisible();
    await expect(row(page, PRIYA, MATH)).toHaveCount(0);
    await expect(page.getByText('Total: 3', { exact: true })).toBeVisible();
  });

  test('requires student and course selections', async ({ adminPage: page }) => {
    await openCreate(page);
    await button(page, 'Create Enrollment').click();
    await expect(page.getByText('Select a student.', { exact: true })).toBeVisible();
    await expect(page.getByText('Select a course.', { exact: true })).toBeVisible();
    await expect(heading(page, 'Create Enrollment')).toBeVisible();
  });

  test('requires a valid enrollment date', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillCreate(page);
    await page.getByLabel('Enrollment Date', { exact: true }).clear();
    await button(page, 'Create Enrollment').click();
    // Zod's default date message can change across versions. Assert the
    // field error is rendered, not a library-specific English string.
    await expect(page.locator('#enrollment-date').locator('..').locator('p')).toBeVisible();
    await expect(heading(page, 'Create Enrollment')).toBeVisible();
  });

  test('rejects a future enrollment date', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillCreate(page);
    const input = page.getByLabel('Enrollment Date', { exact: true });
    const today = await input.getAttribute('max');
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await input.fill(nextDate(today!));
    await button(page, 'Create Enrollment').click();
    await expect(page.getByText('Enrollment date cannot be in the future.', { exact: true })).toBeVisible();
  });

  test('rejects notes exceeding 1000 characters', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillCreate(page);
    await page.getByLabel('Notes', { exact: true }).fill('x'.repeat(1001));
    await button(page, 'Create Enrollment').click();
    await expect(page.getByText('Notes cannot exceed 1000 characters.', { exact: true })).toBeVisible();
  });

  test('rejects duplicate student-course pairs without adding a record', async ({ adminPage: page }) => {
    await openCreate(page);
    await fillCreate(page, 'ST001', 'CR001');
    await button(page, 'Create Enrollment').click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('Student is already registered for this course.');
    await button(page, 'Cancel').click();
    await expect(records(page)).toHaveCount(3);
  });

  test('excludes inactive students from creation options', async ({ adminPage: page }) => {
    await openCreate(page);
    const select = page.getByLabel('Select Student', { exact: true });
    await expect(select.locator('option[value="ST001"]')).toHaveText('Rahul Sharma (ROLL001)');
    await expect(select.locator('option[value="ST003"]')).toHaveCount(0);
  });

  test('excludes an inactive course after course management updates it', async ({ adminPage: page }) => {
    await navigateTo(page, 'ADMIN', 'Courses');
    const course = page.getByRole('row').filter({ has: page.getByText('MA101', { exact: true }) });
    await course.getByRole('button', { name: 'Deactivate', exact: true }).click();
    await expect(heading(page, 'Confirm status change')).toBeVisible();
    await expect(page.getByText('Deactivate Mathematics?', { exact: true })).toBeVisible();
    await button(page, 'Confirm').click();
    await expect(course.getByRole('cell', { name: 'INACTIVE', exact: true })).toBeVisible();
    await openEnrollments(page);
    await openCreate(page);
    await expect(page.getByLabel('Select Course', { exact: true }).locator('option[value="CR003"]')).toHaveCount(0);
    await expect(page.getByLabel('Select Course', { exact: true }).locator('option[value="CR001"]')).toHaveCount(1);
  });

  test('shows enrollment details and returns to the list', async ({ adminPage: page }) => {
    await action(page, RAHUL, CS, 'View enrollment');
    await expect(heading(page, 'Enrollment Details')).toBeVisible();
    await expect(detail(page, 'Enrollment ID')).toHaveText('EN001');
    await expect(detail(page, 'Student')).toHaveText(RAHUL);
    await expect(detail(page, 'Roll Number')).toHaveText('ROLL001');
    await expect(detail(page, 'Course Code')).toHaveText('CS101');
    await expect(detail(page, 'Enrollment Date')).toHaveText(SEED_DATE);
    await expect(detail(page, 'Status')).toHaveText('ACTIVE');
    await expect(detail(page, 'Notes')).toHaveText('Regular enrollment.');
    await button(page, 'Back').click();
    await expect(table(page)).toBeVisible();
  });

  test('edits date and notes while preserving immutable student/course references', async ({ adminPage: page }) => {
    await action(page, RAHUL, CS, 'Edit enrollment');
    await expect(heading(page, 'Edit Enrollment')).toBeVisible();
    const student = page.getByLabel('Select Student', { exact: true });
    const course = page.getByLabel('Select Course', { exact: true });
    await expect(student).toHaveJSProperty('readOnly', true);
    await expect(course).toHaveJSProperty('readOnly', true);
    await expect(student).toHaveValue('Rahul Sharma (ROLL001)');
    await expect(course).toHaveValue('Computer Science (CS101)');
    await page.getByLabel('Enrollment Date', { exact: true }).fill('2026-11-30');
    await page.getByLabel('Notes', { exact: true }).fill('Updated enrollment notes');
    await button(page, 'Update Enrollment').click();
    await expect(heading(page, 'Enrollment Details')).toBeVisible();
    await expect(detail(page, 'Enrollment ID')).toHaveText('EN001');
    await expect(detail(page, 'Student')).toHaveText(RAHUL);
    await expect(detail(page, 'Course')).toHaveText(CS);
    await expect(detail(page, 'Enrollment Date')).toHaveText('2026-11-30');
    await expect(detail(page, 'Notes')).toHaveText('Updated enrollment notes');
    await button(page, 'Back').click();
    await expect(row(page, RAHUL, CS)).toContainText('2026-11-30');
  });

  test('cancels editing without changing saved notes', async ({ adminPage: page }) => {
    await action(page, RAHUL, CS, 'Edit enrollment');
    await page.getByLabel('Notes', { exact: true }).fill('Unsaved edits');
    await button(page, 'Cancel').click();
    await action(page, RAHUL, CS, 'View enrollment');
    await expect(detail(page, 'Notes')).toHaveText('Regular enrollment.');
  });

  for (const [actionName, title, status] of [
    ['Complete', 'Complete Enrollment', 'COMPLETED'],
    ['Cancel', 'Cancel Enrollment', 'CANCELLED'],
  ] as const) {
    test(`transitions active enrollment to ${status} and disables further transitions/edits`, async ({ adminPage: page }) => {
      await action(page, PRIYA, CS, actionName);
      const dialog = await confirm(page, title);
      await expect(dialog).toHaveCount(0);
      const target = row(page, PRIYA, CS);
      await expect(target.getByRole('cell', { name: status, exact: true })).toBeVisible();
      for (const name of ['Edit enrollment', 'Complete', 'Cancel']) {
        await expect(target.getByRole('button', { name, exact: true })).toBeDisabled();
      }
      await action(page, PRIYA, CS, 'View enrollment');
      await expect(detail(page, 'Status')).toHaveText(status);
      await expect(button(page, 'Edit Enrollment')).toBeDisabled();
    });
  }

  test('dismisses a status confirmation without changing status', async ({ adminPage: page }) => {
    await action(page, PRIYA, CS, 'Complete');
    await dismiss(page, 'Complete Enrollment');
    await expect(row(page, PRIYA, CS).getByRole('cell', { name: 'ACTIVE', exact: true })).toBeVisible();
  });

  test('deletes a newly created enrollment and verifies list after navigation', async ({ adminPage: page }) => {
    await createEnrollment(page);
    await action(page, PRIYA, MATH, 'Delete enrollment');
    const dialog = await confirm(page, 'Delete Enrollment');
    await expect(dialog).toHaveCount(0);
    await expect(row(page, PRIYA, MATH)).toHaveCount(0);
    await expect(page.getByText('Total: 3', { exact: true })).toBeVisible();
    await navigateTo(page, 'ADMIN', 'Dashboard');
    await openEnrollments(page);
    await expect(row(page, PRIYA, MATH)).toHaveCount(0);
    await expect(records(page)).toHaveCount(3);
  });

  test('dismisses deletion and retains the record', async ({ adminPage: page }) => {
    await action(page, PRIYA, CS, 'Delete enrollment');
    await dismiss(page, 'Delete Enrollment');
    await expect(row(page, PRIYA, CS)).toBeVisible();
    await expect(records(page)).toHaveCount(3);
  });

  for (const [search, count] of [
    ['priya', 1],
    ['roll001', 2],
    ['computer science', 2],
    ['wd101', 1],
  ] as const) {
    test(`searches records by ${search}`, async ({ adminPage: page }) => {
      await page.getByLabel('Search enrollments', { exact: true }).fill(search);
      await expect(page.getByText(`Total: ${count}`, { exact: true })).toBeVisible();
      await expect(records(page)).toHaveCount(count);
      for (const record of await records(page).all()) {
        await expect(record).toContainText(search, { ignoreCase: true });
      }
    });
  }

  test('filters by student and course together and resets both filters', async ({ adminPage: page }) => {
    await page.getByLabel('Filter by student', { exact: true }).selectOption('ST001');
    await expect(records(page)).toHaveCount(2);
    await expect(row(page, PRIYA, CS)).toHaveCount(0);
    await page.getByLabel('Filter by course', { exact: true }).selectOption('CR002');
    await expect(records(page)).toHaveCount(1);
    await expect(row(page, RAHUL, WEB)).toBeVisible();
    await page.getByLabel('Filter by student', { exact: true }).selectOption('');
    await page.getByLabel('Filter by course', { exact: true }).selectOption('');
    await expect(records(page)).toHaveCount(3);
  });

  test('filters completed and cancelled enrollments', async ({ adminPage: page }) => {
    await action(page, PRIYA, CS, 'Complete');
    await expect(await confirm(page, 'Complete Enrollment')).toHaveCount(0);
    await action(page, RAHUL, WEB, 'Cancel');
    await expect(await confirm(page, 'Cancel Enrollment')).toHaveCount(0);
    const filter = page.getByLabel('Filter by status', { exact: true });
    await filter.selectOption('COMPLETED');
    await expect(records(page)).toHaveCount(1);
    await expect(row(page, PRIYA, CS)).toBeVisible();
    await filter.selectOption('CANCELLED');
    await expect(records(page)).toHaveCount(1);
    await expect(row(page, RAHUL, WEB)).toBeVisible();
    await filter.selectOption('ACTIVE');
    await expect(row(page, RAHUL, CS)).toBeVisible();
    await expect(records(page)).toHaveCount(1);
  });

  test('recovers from an empty debounced search', async ({ adminPage: page }) => {
    const search = page.getByLabel('Search enrollments', { exact: true });
    await search.fill('E2E-no-matching-record');
    await expect(page.getByText('No enrollments found', { exact: true })).toBeVisible();
    await expect(page.getByText('Total: 0', { exact: true })).toBeVisible();
    await expect(button(page, 'Previous')).toBeDisabled();
    await expect(button(page, 'Next')).toBeDisabled();
    await search.clear();
    await expect(records(page)).toHaveCount(3);
  });

  test('blocks deletion when saved attendance references the enrollment', async ({ adminPage: page }) => {
    await saveAttendanceForRahul(page);
    await action(page, RAHUL, CS, 'Delete enrollment');
    const dialog = await confirm(page, 'Delete Enrollment');
    await expect(dialog.getByRole('alert')).toHaveText('Operation failed. Please try again.');
    await expect(page.getByText('Cannot delete an enrollment with attendance records.', { exact: true })).toBeVisible();
    await dismiss(page, 'Delete Enrollment');
    await expect(row(page, RAHUL, CS)).toBeVisible();
  });

  test('blocks changing enrollment date to after existing attendance', async ({ adminPage: page }) => {
    await saveAttendanceForRahul(page);
    await action(page, RAHUL, CS, 'Edit enrollment');
    await page.getByLabel('Enrollment Date', { exact: true }).fill(nextDate(SEED_DATE));
    await button(page, 'Update Enrollment').click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('Enrollment date cannot be later than existing attendance.');
    await button(page, 'Cancel').click();
    await expect(row(page, RAHUL, CS)).toContainText(SEED_DATE);
  });
});

// Use valid isolated mock records for pagination and a dependency scenario.
// Setup runs in the authenticated browser, not the Node test process, so these
// are the same in-memory repositories consumed by the frontend.
test('paginates 11 enrollments and resets to page one when the filter changes', async ({ adminPage: page }) => {
  const stamp = '2026-12-02T09:00:00Z';
  const courses: Course[] = Array.from({ length: 8 }, (_, i) => ({
    id: `E2E-CR-${i}`, code: `E2E-${i}`, name: `Pagination Course ${i}`,
    description: 'Synthetic pagination fixture', teacherId: 'TCH002',
    status: 'ACTIVE', createdAt: stamp, updatedAt: stamp,
  }));
  const enrollments: Enrollment[] = courses.map((course, i) => ({
    id: `E2E-EN-${i}`, studentId: 'ST002', courseId: course.id,
    enrollmentDate: SEED_DATE, status: 'ACTIVE', notes: '',
    createdAt: stamp, updatedAt: stamp,
  }));
  await page.evaluate(async ({ courses, enrollments }) => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    academicRepository.courses.push(...courses);
    enrollmentRepository.enrollments.push(...enrollments);
  }, { courses, enrollments });
  await openEnrollments(page);
  await expect(page.getByText('Total: 11', { exact: true })).toBeVisible();
  await expect(records(page)).toHaveCount(10);
  await expect(page.getByText('1 / 2', { exact: true })).toBeVisible();
  await expect(button(page, 'Previous')).toBeDisabled();
  await button(page, 'Next').click();
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
  await expect(records(page)).toHaveCount(1);
  await expect(button(page, 'Next')).toBeDisabled();
  await button(page, 'Previous').click();
  await expect(page.getByText('1 / 2', { exact: true })).toBeVisible();
  await expect(records(page)).toHaveCount(10);
  await button(page, 'Next').click();
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
  await page.getByLabel('Filter by course', { exact: true }).selectOption('CR002');
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible();
  await expect(row(page, RAHUL, WEB)).toBeVisible();
  await expect(records(page)).toHaveCount(1);
});

test('blocks deletion and invalid date changes when existing results reference the enrollment', async ({ adminPage: page }) => {
  const stamp = '2026-12-02T09:00:00Z';
  const exam: Exam = {
    id: 'E2E-EX001', name: 'Synthetic result exam', courseId: 'CR001',
    subjectId: 'SB001', type: 'MIDTERM', examDate: SEED_DATE,
    startTime: '09:00', duration: 60, totalMarks: 100, passingMarks: 40,
    description: 'Synthetic fixture', status: 'COMPLETED', createdAt: stamp, updatedAt: stamp,
  };
  const result: Result = {
    id: 'E2E-RE001', studentId: 'ST001', examId: exam.id, enrollmentId: 'EN001',
    marksObtained: 85, totalMarks: 100, passingMarks: 40, remarks: '',
    percentage: 85, grade: 'A', status: 'PASS', createdAt: stamp, updatedAt: stamp,
  };
  await page.evaluate(async ({ exam, result }) => {
    const examPath = '/src/mocks/exam.repository.ts';
    const resultPath = '/src/mocks/result.repository.ts';
    const { examRepository } = await import(/* @vite-ignore */ examPath);
    const { resultRepository } = await import(/* @vite-ignore */ resultPath);
    examRepository.exams.push(exam);
    resultRepository.results.push(result);
  }, { exam, result });
  await openEnrollments(page);
  await action(page, RAHUL, CS, 'Delete enrollment');
  const dialog = await confirm(page, 'Delete Enrollment');
  await expect(dialog.getByRole('alert')).toHaveText('Operation failed. Please try again.');
  await expect(page.getByText('Cannot delete an enrollment with existing results.', { exact: true })).toBeVisible();
  await dismiss(page, 'Delete Enrollment');
  await expect(row(page, RAHUL, CS)).toBeVisible();
  await action(page, RAHUL, CS, 'Edit enrollment');
  await page.getByLabel('Enrollment Date', { exact: true }).fill(nextDate(SEED_DATE));
  await button(page, 'Update Enrollment').click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Enrollment date conflicts with existing results.');
  await button(page, 'Cancel').click();
  await expect(row(page, RAHUL, CS)).toContainText(SEED_DATE);
});

test('redirects anonymous access to enrollment management to login', async ({ page }) => {
  await page.goto(ROUTES.ADMIN.ENROLLMENTS);
  await expectLoginPage(page);
});

test('denies TEACHER access to the admin enrollment route', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.ENROLLMENTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});

test('denies STUDENT access to the admin enrollment route', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.ENROLLMENTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});
