import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES } from '../fixtures/test-data';
import { expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import type { Attendance, AttendanceStatus } from '../../../src/features/attendance/types/attendance.types';

// Current application uses development-only in-memory repositories.
// No test connects to the real API or MongoDB Atlas.
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const DATE = '2026-12-01';
const NEXT_DATE = '2026-12-02';
const THIRD_DATE = '2026-12-03';
const FOURTH_DATE = '2026-12-04';

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const course = (page: Page) => page.getByLabel('Course', { exact: true });
const subject = (page: Page) => page.getByLabel('Subject', { exact: true });
const date = (page: Page) => page.getByLabel('Attendance Date', { exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Daily attendance', exact: true });
const row = (page: Page, student: string) =>
  table(page).getByRole('row').filter({
    has: page.getByText(student, { exact: true }),
  });
const studentRows = (page: Page) =>
  table(page).getByRole('row').filter({ has: button(page, 'View Report') });
const status = (page: Page, student: string) =>
  page.getByLabel(`Attendance for ${student}`, { exact: true });
const remarks = (page: Page, student: string) =>
  page.getByLabel(`Remarks for ${student}`, { exact: true });
const recordState = (page: Page, student: string, state: string) =>
  row(page, student).getByRole('cell', { name: state, exact: true });
const dirty = (page: Page) =>
  page.getByText('You have unsaved attendance changes.', { exact: true });
const reportHeading = (page: Page) =>
  heading(page, 'Student Subject Attendance Report');
const report = (page: Page) => reportHeading(page).locator('../..');

// AttendanceSummary renders a label and value within each card.
function stat(scope: Page | Locator, label: string) {
  return scope.getByText(label, { exact: true }).locator('..').locator('p').last();
}

async function openAttendance(page: Page) {
  await navigateTo(page, 'ADMIN', 'Attendance');
  await expect(heading(page, 'Attendance Management')).toBeVisible();
  await expect(course(page)).toBeVisible();
}

async function selectSession(page: Page, courseId = 'CR001', subjectId = 'SB001', day = DATE) {
  await course(page).selectOption(courseId);
  await subject(page).selectOption(subjectId);
  await date(page).fill(day);
}

async function loadSession(page: Page, courseId = 'CR001', subjectId = 'SB001', day = DATE) {
  await selectSession(page, courseId, subjectId, day);
  await button(page, 'Load Students').click();
  await expect(table(page)).toBeVisible();
}

async function leaveSession(page: Page, accept = true) {
  const dialogPromise = page.waitForEvent('dialog');
  const click = button(page, 'Change Selection').click();
  const dialog = await dialogPromise;
  try {
    expect(dialog.type()).toBe('confirm');
    expect(dialog.message()).toContain('Unsaved changes will be discarded.');
  } finally {
    if (accept) await dialog.accept();
    else await dialog.dismiss();
    await click;
  }
  if (accept) {
    await expect(table(page)).toHaveCount(0);
    await expect(course(page)).toBeEnabled();
  } else {
    await expect(table(page)).toBeVisible();
  }
}

async function save(page: Page, students: string[]) {
  await button(page, 'Save Attendance').click();
  for (const student of students) {
    await expect(recordState(page, student, 'Saved')).toBeVisible();
  }
  await expect(dirty(page)).toHaveCount(0);
  await expect(button(page, 'Save Attendance')).toBeDisabled();
}

async function mark(page: Page, student: string, value: AttendanceStatus, note?: string) {
  await status(page, student).selectOption(value);
  if (note !== undefined) await remarks(page, student).fill(note);
  await expect(recordState(page, student, 'Unsaved')).toBeVisible();
}

async function openReport(page: Page, student = RAHUL) {
  await row(page, student).getByRole('button', { name: 'View Report', exact: true }).click();
  await expect(reportHeading(page)).toBeVisible();
  await expect(report(page)).toContainText(student);
  await expect(stat(report(page), 'Attendance Rate')).toBeVisible();
}

function nextDate(iso: string) {
  const value = new Date(iso + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

async function readAttendance(page: Page): Promise<Attendance[]> {
  // Read the actual browser mock store, not a separate Node module instance.
  return page.evaluate(async () => {
    const path = '/src/mocks/attendance.repository.ts';
    const { attendanceRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(attendanceRepository.records);
  });
}

async function navigateWithinApp(page: Page, destination: string) {
  // Full document loads reset the demo authentication session.
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}

test.describe('Attendance management (development mocks)', () => {
  test.beforeEach(async ({ adminPage: page }) => {
    await openAttendance(page);
  });

  test('initial selection requires course and subject and defaults to today', async ({ adminPage: page }) => {
    await expect(course(page)).toHaveValue('');
    await expect(subject(page)).toBeDisabled();
    await expect(button(page, 'Load Students')).toBeDisabled();
    const today = await date(page).getAttribute('max');
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await expect(date(page)).toHaveValue(today!);
    await expect(table(page)).toHaveCount(0);
  });

  test('shows only subjects belonging to the selected course and resets selection on course change', async ({ adminPage: page }) => {
    await course(page).selectOption('CR001');
    await expect(subject(page)).toBeEnabled();
    await expect(subject(page).locator('option')).toHaveCount(3);
    await expect(subject(page).locator('option[value="SB001"]')).toHaveText('Data Structures');
    await expect(subject(page).locator('option[value="SB002"]')).toHaveText('Algorithms');
    await expect(subject(page).locator('option[value="SB003"]')).toHaveCount(0);
    await subject(page).selectOption('SB001');
    await expect(button(page, 'Load Students')).toBeEnabled();
    await course(page).selectOption('CR002');
    await expect(subject(page)).toHaveValue('');
    await expect(subject(page).locator('option[value="SB003"]')).toHaveText('React.js');
    await expect(subject(page).locator('option[value="SB001"]')).toHaveCount(0);
    await expect(button(page, 'Load Students')).toBeDisabled();
    await course(page).selectOption('CR003');
    await expect(subject(page).locator('option')).toHaveCount(1);
    await expect(button(page, 'Load Students')).toBeDisabled();
  });

  test('prevents loading with empty or future attendance date', async ({ adminPage: page }) => {
    await selectSession(page);
    await date(page).clear();
    await expect(button(page, 'Load Students')).toBeDisabled();
    const today = await date(page).getAttribute('max');
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await date(page).fill(nextDate(today!));
    await expect(button(page, 'Load Students')).toBeDisabled();
    await date(page).fill(today!);
    await expect(button(page, 'Load Students')).toBeEnabled();
  });

  test('loads only eligible Computer Science students with unmarked statuses', async ({ adminPage: page }) => {
    await loadSession(page);
    await expect(studentRows(page)).toHaveCount(2);
    await expect(row(page, RAHUL)).toContainText('ROLL001');
    await expect(row(page, PRIYA)).toContainText('ROLL002');
    await expect(row(page, 'Amit Verma')).toHaveCount(0);
    await expect(status(page, RAHUL)).toHaveValue('');
    await expect(status(page, PRIYA)).toHaveValue('');
    await expect(recordState(page, RAHUL, 'New')).toBeVisible();
    await expect(stat(page, 'Total Students')).toHaveText('2');
    await expect(stat(page, 'Attendance Rate')).toHaveText('N/A');
    await expect(page.getByText('Marked: 0 / 2 — Unmarked: 2', { exact: true })).toBeVisible();
    await expect(button(page, 'Save Attendance')).toBeDisabled();
    await expect(button(page, 'Reset Changes')).toBeDisabled();
  });

  test('loads only Rahul for Web Development', async ({ adminPage: page }) => {
    await loadSession(page, 'CR002', 'SB003');
    await expect(studentRows(page)).toHaveCount(1);
    await expect(row(page, RAHUL)).toBeVisible();
    await expect(row(page, PRIYA)).toHaveCount(0);
  });

  test('shows empty state before the enrollment date', async ({ adminPage: page }) => {
    await loadSession(page, 'CR001', 'SB001', '2026-11-30');
    await expect(heading(page, 'No eligible students found.')).toBeVisible();
    await expect(studentRows(page)).toHaveCount(0);
    await expect(stat(page, 'Total Students')).toHaveText('0');
    await expect(button(page, 'Mark All Present')).toBeDisabled();
    await expect(button(page, 'Mark All Absent')).toBeDisabled();
    await expect(button(page, 'Save Attendance')).toBeDisabled();
  });

  test('locks selections for an active session and unlocks them after confirmation', async ({ adminPage: page }) => {
    await loadSession(page);
    for (const field of [course(page), subject(page), date(page)]) {
      await expect(field).toBeDisabled();
    }
    await expect(button(page, 'Load Students')).toHaveCount(0);
    await leaveSession(page);
    for (const field of [course(page), subject(page), date(page)]) {
      await expect(field).toBeEnabled();
    }
    await expect(button(page, 'Load Students')).toBeEnabled();
  });

  for (const value of ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const) {
    test(`saves individual ${value} attendance with remarks`, async ({ adminPage: page }) => {
      await loadSession(page);
      await mark(page, RAHUL, value, 'Synthetic E2E note');
      await expect(dirty(page)).toBeVisible();
      await save(page, [RAHUL]);
      await expect(status(page, RAHUL)).toHaveValue(value);
      await expect(remarks(page, RAHUL)).toHaveValue('Synthetic E2E note');
      await expect(recordState(page, PRIYA, 'New')).toBeVisible();
      const data = await readAttendance(page);
      expect(data).toHaveLength(1);
      expect(data[0]).toMatchObject({
        studentId: 'ST001', subjectId: 'SB001', enrollmentId: 'EN001',
        date: DATE, status: value, remarks: 'Synthetic E2E note',
      });
    });
  }

  for (const [name, value, rate] of [
    ['Mark All Present', 'PRESENT', '100%'],
    ['Mark All Absent', 'ABSENT', '0%'],
  ] as const) {
    test(`bulk operation: ${name} and save both students`, async ({ adminPage: page }) => {
      await loadSession(page);
      await button(page, name).click();
      await expect(status(page, RAHUL)).toHaveValue(value);
      await expect(status(page, PRIYA)).toHaveValue(value);
      await expect(stat(page, 'Attendance Rate')).toHaveText(rate);
      await save(page, [RAHUL, PRIYA]);
      const data = await readAttendance(page);
      expect(data).toHaveLength(2);
      expect(data.every(item => item.status === value)).toBe(true);
    });
  }

  test('calculates the summary from mixed present and absent drafts', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'PRESENT');
    await mark(page, PRIYA, 'ABSENT');
    await expect(stat(page, 'Present')).toHaveText('1');
    await expect(stat(page, 'Absent')).toHaveText('1');
    await expect(stat(page, 'Attendance Rate')).toHaveText('50%');
    await expect(page.getByText('Marked: 2 / 2 — Unmarked: 0', { exact: true })).toBeVisible();
    await save(page, [RAHUL, PRIYA]);
    await expect(stat(page, 'Attendance Rate')).toHaveText('50%');
  });

  test('counts late as attended and excludes excused from the percentage denominator', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'LATE');
    await mark(page, PRIYA, 'EXCUSED');
    await expect(stat(page, 'Late')).toHaveText('1');
    await expect(stat(page, 'Excused')).toHaveText('1');
    await expect(stat(page, 'Attendance Rate')).toHaveText('100%');
    await mark(page, RAHUL, 'EXCUSED');
    await expect(stat(page, 'Excused')).toHaveText('2');
    await expect(stat(page, 'Attendance Rate')).toHaveText('N/A');
    await save(page, [RAHUL, PRIYA]);
  });

  test('requires status for remarks-only drafts and clears validation once status is selected', async ({ adminPage: page }) => {
    await loadSession(page);
    await remarks(page, RAHUL).fill('Pending status');
    await expect(page.getByRole('alert').filter({ hasText: 'Select an attendance status for every changed student.' })).toBeVisible();
    await expect(button(page, 'Save Attendance')).toBeDisabled();
    expect(await readAttendance(page)).toHaveLength(0);
    await mark(page, RAHUL, 'LATE');
    await expect(page.getByText('Select an attendance status for every changed student.', { exact: true })).toHaveCount(0);
    await save(page, [RAHUL]);
  });

  test('enforces the 500-character remarks limit', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'PRESENT');
    await expect(remarks(page, RAHUL)).toHaveAttribute('maxlength', '500');
    await remarks(page, RAHUL).fill('x'.repeat(501));
    await expect(remarks(page, RAHUL)).toHaveValue('x'.repeat(500));
    await save(page, [RAHUL]);
    expect((await readAttendance(page))[0].remarks).toHaveLength(500);
  });

  test('reset discards unsaved statuses and remarks without writing records', async ({ adminPage: page }) => {
    await loadSession(page);
    await button(page, 'Mark All Absent').click();
    await remarks(page, RAHUL).fill('Unsaved note');
    await expect(dirty(page)).toBeVisible();
    await button(page, 'Reset Changes').click();
    await expect(status(page, RAHUL)).toHaveValue('');
    await expect(status(page, PRIYA)).toHaveValue('');
    await expect(remarks(page, RAHUL)).toHaveValue('');
    await expect(dirty(page)).toHaveCount(0);
    await expect(button(page, 'Save Attendance')).toBeDisabled();
    expect(await readAttendance(page)).toHaveLength(0);
  });

  test('reset restores the last saved value rather than clearing a saved record', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'PRESENT', 'Saved note');
    await save(page, [RAHUL]);
    await mark(page, RAHUL, 'ABSENT', 'Unsaved correction');
    await button(page, 'Reset Changes').click();
    await expect(status(page, RAHUL)).toHaveValue('PRESENT');
    await expect(remarks(page, RAHUL)).toHaveValue('Saved note');
    await expect(recordState(page, RAHUL, 'Saved')).toBeVisible();
  });

  test('dismissing the native confirmation retains unsaved changes', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'LATE', 'Unsaved draft');
    await leaveSession(page, false);
    await expect(status(page, RAHUL)).toHaveValue('LATE');
    await expect(remarks(page, RAHUL)).toHaveValue('Unsaved draft');
    await expect(dirty(page)).toBeVisible();
    expect(await readAttendance(page)).toHaveLength(0);
  });

  test('accepting the confirmation discards unsaved changes when reopening the session', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'LATE', 'Unsaved draft');
    await leaveSession(page);
    await loadSession(page);
    await expect(status(page, RAHUL)).toHaveValue('');
    await expect(remarks(page, RAHUL)).toHaveValue('');
    await expect(recordState(page, RAHUL, 'New')).toBeVisible();
    expect(await readAttendance(page)).toHaveLength(0);
  });

  test('searches case-insensitively by name and roll number and recovers from no results', async ({ adminPage: page }) => {
    await loadSession(page);
    const search = page.getByLabel('Search students', { exact: true });
    await search.fill('  PRIYA  ');
    await expect(row(page, PRIYA)).toBeVisible();
    await expect(row(page, RAHUL)).toHaveCount(0);
    await search.fill('roll001');
    await expect(row(page, RAHUL)).toBeVisible();
    await expect(row(page, PRIYA)).toHaveCount(0);
    await search.fill('E2E-no-match');
    await expect(heading(page, 'No eligible students found.')).toBeVisible();
    await search.clear();
    await expect(studentRows(page)).toHaveCount(2);
  });

  test('retains drafts and saves all changed students even when search hides a row', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'PRESENT');
    const search = page.getByLabel('Search students', { exact: true });
    await search.fill('Priya');
    await mark(page, PRIYA, 'ABSENT');
    await expect(row(page, RAHUL)).toHaveCount(0);
    await expect(stat(page, 'Attendance Rate')).toHaveText('50%');
    await save(page, [PRIYA]);
    await search.clear();
    await expect(recordState(page, RAHUL, 'Saved')).toBeVisible();
    await expect(status(page, RAHUL)).toHaveValue('PRESENT');
    expect(await readAttendance(page)).toHaveLength(2);
  });

  test('corrects an existing record without creating a duplicate', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'PRESENT', 'Original');
    await save(page, [RAHUL]);
    const original = (await readAttendance(page))[0];
    await mark(page, RAHUL, 'ABSENT', 'Corrected');
    await save(page, [RAHUL]);
    const data = await readAttendance(page);
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ id: original.id, status: 'ABSENT', remarks: 'Corrected' });
    await openReport(page);
    await expect(stat(report(page), 'Total Students')).toHaveText('1');
    await expect(stat(report(page), 'Absent')).toHaveText('1');
    await expect(stat(report(page), 'Attendance Rate')).toHaveText('0%');
  });

  test('reopens saved records after SPA navigation', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'LATE', 'Saved before navigating');
    await save(page, [RAHUL]);
    await navigateTo(page, 'ADMIN', 'Dashboard');
    await openAttendance(page);
    await loadSession(page);
    await expect(recordState(page, RAHUL, 'Saved')).toBeVisible();
    await expect(status(page, RAHUL)).toHaveValue('LATE');
    await expect(remarks(page, RAHUL)).toHaveValue('Saved before navigating');
  });

  test('isolates saved attendance by date and subject', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'PRESENT');
    await save(page, [RAHUL]);
    await leaveSession(page);
    await loadSession(page, 'CR001', 'SB001', NEXT_DATE);
    await expect(recordState(page, RAHUL, 'New')).toBeVisible();
    await expect(status(page, RAHUL)).toHaveValue('');
    await mark(page, RAHUL, 'ABSENT');
    await save(page, [RAHUL]);
    await leaveSession(page);
    await loadSession(page, 'CR001', 'SB002', DATE);
    await expect(status(page, RAHUL)).toHaveValue('');
    await expect(recordState(page, RAHUL, 'New')).toBeVisible();
    expect(await readAttendance(page)).toHaveLength(2);
  });

  test('shows an empty student report, then updates an open report after save', async ({ adminPage: page }) => {
    await loadSession(page);
    await openReport(page);
    await expect(stat(report(page), 'Total Students')).toHaveText('0');
    await expect(stat(report(page), 'Attendance Rate')).toHaveText('N/A');
    await mark(page, RAHUL, 'PRESENT');
    await save(page, [RAHUL]);
    await expect(stat(report(page), 'Total Students')).toHaveText('1');
    await expect(stat(report(page), 'Attendance Rate')).toHaveText('100%');
    await report(page).getByRole('button', { name: 'Close', exact: true }).click();
    await expect(reportHeading(page)).toHaveCount(0);
  });

  test('aggregates the subject report across saved dates and excludes other subjects', async ({ adminPage: page }) => {
    test.setTimeout(60_000);
    for (const [day, value] of [
      [DATE, 'PRESENT'], [NEXT_DATE, 'LATE'], [THIRD_DATE, 'ABSENT'], [FOURTH_DATE, 'EXCUSED'],
    ] as const) {
      await loadSession(page, 'CR001', 'SB001', day);
      await mark(page, RAHUL, value);
      await save(page, [RAHUL]);
      await leaveSession(page);
    }
    await loadSession(page, 'CR001', 'SB002', DATE);
    await mark(page, RAHUL, 'ABSENT');
    await save(page, [RAHUL]);
    await leaveSession(page);
    await loadSession(page);
    await openReport(page);
    for (const label of ['Present', 'Absent', 'Late', 'Excused']) {
      await expect(stat(report(page), label)).toHaveText('1');
    }
    await expect(stat(report(page), 'Total Students')).toHaveText('4');
    await expect(stat(report(page), 'Attendance Rate')).toHaveText('66.67%');
    expect(await readAttendance(page)).toHaveLength(5);
  });

  test('allows historical corrections after cancellation but excludes new attendance', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, RAHUL, 'PRESENT');
    await save(page, [RAHUL]);
    await navigateTo(page, 'ADMIN', 'Enrollments');
    const enrollment = page.getByRole('table', { name: 'Enrollment records', exact: true })
      .getByRole('row').filter({ has: page.getByText(RAHUL, { exact: true }) })
      .filter({ has: page.getByText('Computer Science', { exact: true }) });
    await enrollment.getByRole('button', { name: 'Cancel', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: 'Cancel Enrollment', exact: true });
    await confirm.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(enrollment.getByRole('cell', { name: 'CANCELLED', exact: true })).toBeVisible();
    await openAttendance(page);
    await loadSession(page);
    await expect(recordState(page, RAHUL, 'Saved')).toBeVisible();
    await mark(page, RAHUL, 'EXCUSED');
    await save(page, [RAHUL]);
    await leaveSession(page);
    await loadSession(page, 'CR001', 'SB001', NEXT_DATE);
    await expect(row(page, RAHUL)).toHaveCount(0);
    await expect(row(page, PRIYA)).toBeVisible();
  });

  test('rolls back a staged correction when a later student becomes ineligible', async ({ adminPage: page }) => {
    await loadSession(page);
    await mark(page, PRIYA, 'PRESENT', 'Original record');
    await save(page, [PRIYA]);
    const original = await readAttendance(page);
    // Rows are sorted Priya, then Rahul. Stage an update to Priya first.
    await mark(page, PRIYA, 'ABSENT', 'Must not be committed');
    await mark(page, RAHUL, 'LATE');
    // Simulate a concurrent eligibility change after the session loaded.
    await page.evaluate(async () => {
      const path = '/src/mocks/student.repository.ts';
      const { studentRepository } = await import(/* @vite-ignore */ path);
      const student = studentRepository.students.find((item: { id: string }) => item.id === 'ST001');
      student.status = 'INACTIVE';
    });
    await button(page, 'Save Attendance').click();
    await expect(page.getByText('Student ROLL001 is not eligible for attendance.', { exact: true })).toBeVisible();
    await expect(recordState(page, RAHUL, 'Unsaved')).toBeVisible();
    await expect(recordState(page, PRIYA, 'Unsaved')).toBeVisible();
    expect(await readAttendance(page)).toEqual(original);
    await expect(dirty(page)).toBeVisible();
  });
});

// Isolated test-only mock setup: app source and shared fixtures remain unchanged.
for (const kind of ['student', 'course', 'subject'] as const) {
  test(`excludes inactive ${kind} from new attendance eligibility`, async ({ adminPage: page }) => {
    await page.evaluate(async inactive => {
      if (inactive === 'student') {
        const path = '/src/mocks/student.repository.ts';
        const { studentRepository } = await import(/* @vite-ignore */ path);
        studentRepository.students.find((item: { id: string }) => item.id === 'ST001').status = 'INACTIVE';
      } else {
        const path = '/src/mocks/academic.repository.ts';
        const { academicRepository } = await import(/* @vite-ignore */ path);
        const items = inactive === 'course' ? academicRepository.courses : academicRepository.subjects;
        items.find((item: { id: string }) => item.id === (inactive === 'course' ? 'CR001' : 'SB001')).status = 'INACTIVE';
      }
    }, kind);
    await openAttendance(page);
    await loadSession(page);
    await expect(row(page, RAHUL)).toHaveCount(0);
    if (kind === 'student') {
      await expect(row(page, PRIYA)).toBeVisible();
      await expect(studentRows(page)).toHaveCount(1);
    } else {
      await expect(heading(page, 'No eligible students found.')).toBeVisible();
      await expect(studentRows(page)).toHaveCount(0);
    }
  });
}

// Inject one transient failure in the local development service, then verify
// that the actual retry UI recovers. No request interception or real API use.
async function failOnce(page: Page, method: 'getOptions' | 'getAttendance' | 'getStudentReport') {
  await page.evaluate(async name => {
    const path = '/src/features/attendance/services/attendance.service.ts';
    const { attendanceService } = await import(/* @vite-ignore */ path);
    const original = attendanceService[name].bind(attendanceService);
    attendanceService[name] = async (...args: unknown[]) => {
      attendanceService[name] = original;
      throw new Error(`Synthetic ${name} failure (${args.length} arguments)`);
    };
  }, method);
}

test('recovers from attendance options loading failure via Try Again', async ({ adminPage: page }) => {
  await failOnce(page, 'getOptions');
  await navigateTo(page, 'ADMIN', 'Attendance');
  const error = page.getByRole('alert').filter({ hasText: 'Attendance options unavailable' });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(heading(page, 'Attendance Management')).toBeVisible();
  await loadSession(page);
  await expect(row(page, RAHUL)).toBeVisible();
});

test('recovers from session loading failure via Try Again', async ({ adminPage: page }) => {
  await failOnce(page, 'getAttendance');
  await openAttendance(page);
  await selectSession(page);
  await button(page, 'Load Students').click();
  const error = page.getByRole('alert').filter({ hasText: 'Attendance unavailable' });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(table(page)).toBeVisible();
  await expect(studentRows(page)).toHaveCount(2);
});

test('recovers from student report failure via Try Again', async ({ adminPage: page }) => {
  await failOnce(page, 'getStudentReport');
  await openAttendance(page);
  await loadSession(page);
  await row(page, RAHUL).getByRole('button', { name: 'View Report', exact: true }).click();
  const error = report(page).getByRole('alert').filter({ hasText: 'Report unavailable' });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(stat(report(page), 'Total Students')).toHaveText('0');
});

test('redirects anonymous admin attendance access to login', async ({ page }) => {
  await page.goto(ROUTES.ADMIN.ATTENDANCE);
  await expectLoginPage(page);
});

test('denies TEACHER access to admin attendance', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.ATTENDANCE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});

test('denies STUDENT access to admin attendance', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.ATTENDANCE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});
