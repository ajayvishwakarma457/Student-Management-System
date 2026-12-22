import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { AttendanceStatus } from '../../../src/features/attendance/types/attendance.types';
import type { Exam } from '../../../src/features/exams/types/exam.types';

const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const DAY = '2026-12-18';
const DATE = '2026-12-01';
const EXAM = 'Cross Portal Midterm';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page, name: string) => page.getByRole('table', { name, exact: true });
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const metric = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
const roleHeading: Record<Role, string> = { ADMIN: 'Admin Dashboard', TEACHER: 'Welcome, Rajesh Sharma', STUDENT: 'Welcome, Rahul Sharma' };

// The mock repositories live in this SPA document. Never reload between roles:
// each switch uses the real sign-out and sign-in controls.
async function signIn(page: Page, role: Role) {
  await expectLoginPage(page);
  const credentials = credentialsFor(role);
  await field(page, 'Email address').fill(credentials.email);
  await field(page, 'Password').fill(credentials.password);
  await button(page, 'Sign In').click();
  await expectDashboard(page, role);
  await expect(heading(page, roleHeading[role])).toBeVisible();
  if (role === 'ADMIN') await expect(page.getByRole('region', { name: 'Dashboard statistics' })).toBeVisible();
}
async function switchRole(page: Page, role: Role) {
  await logout(page);
  await signIn(page, role);
}
async function openTable(page: Page, role: Role, label: string, name: string) {
  await navigateTo(page, role, label);
  await expect(table(page, name)).toBeVisible();
  return table(page, name);
}
async function start(page: Page, role: Role) {
  await page.goto(ROUTES.LOGIN);
  await signIn(page, role);
}
async function openAttendanceEditor(page: Page) {
  await navigateTo(page, 'ADMIN', 'Attendance');
  await expect(heading(page, 'Attendance Management')).toBeVisible();
  await field(page, 'Course').selectOption('CR001');
  await field(page, 'Subject').selectOption('SB001');
  await field(page, 'Attendance Date').fill(DATE);
  await button(page, 'Load Students').click();
  await expect(table(page, 'Daily attendance')).toBeVisible();
}
async function saveAttendance(page: Page, updates: [string, AttendanceStatus][]) {
  for (const [student, status] of updates) {
    await field(page, 'Attendance for ' + student).selectOption(status);
    await field(page, 'Remarks for ' + student).fill('Private synthetic attendance remark');
  }
  await button(page, 'Save Attendance').click();
  for (const [student] of updates) {
    await expect(table(page, 'Daily attendance').getByRole('row').filter({ has: page.getByText(student, { exact: true }) })
      .getByRole('cell', { name: 'Saved', exact: true })).toBeVisible();
  }
  await expect(button(page, 'Save Attendance')).toBeDisabled();
}
async function checkTeacherAttendance(page: Page, rate: string, rahul: AttendanceStatus) {
  await expect(metric(page, 'Attendance Rate')).toHaveText(rate);
  const list = await openTable(page, 'TEACHER', 'Attendance', 'Student Attendance');
  await expect(list.locator('tbody tr')).toHaveCount(2);
  await expect(list.getByRole('row').filter({ has: page.getByRole('cell', { name: RAHUL, exact: true }) }).getByRole('cell'))
    .toHaveText([RAHUL, 'Data Structures', DATE, rahul]);
  await expect(list.getByRole('row').filter({ has: page.getByRole('cell', { name: PRIYA, exact: true }) }).getByRole('cell'))
    .toHaveText([PRIYA, 'Data Structures', DATE, 'ABSENT']);
}
async function checkStudentAttendance(page: Page, rate: string, status: AttendanceStatus) {
  await expect(metric(page, 'Attendance')).toHaveText(rate);
  const list = await openTable(page, 'STUDENT', 'My Attendance', 'My Attendance');
  await expect(list.locator('tbody tr')).toHaveCount(1);
  await expect(list.locator('tbody td')).toHaveText(['Data Structures', DATE, 'Attendance record', status]);
  await expect(list).not.toContainText(PRIYA);
  await expect(list).not.toContainText('Private synthetic attendance remark');
}
async function checkExam(page: Page, role: 'TEACHER' | 'STUDENT', status: string) {
  const list = await openTable(page, role, role === 'TEACHER' ? 'Exams' : 'My Exams', 'My Examinations');
  await expect(list.locator('tbody tr')).toHaveCount(1);
  await expect(list.locator('tbody td')).toHaveText([EXAM, role === 'TEACHER' ? 'Computer Science' : 'Data Structures', DAY + ' · 10:00 IST', status]);
}
async function transition(page: Page, action: string, status: string) {
  const list = await openTable(page, 'ADMIN', 'Exams', 'Examination records');
  const row = list.getByRole('row').filter({ has: page.getByText(EXAM, { exact: true }) });
  await row.getByRole('button', { name: action, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm Exam Action', exact: true });
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row.getByRole('cell', { name: status, exact: true })).toBeVisible();
}
const marks = (page: Page, name: string) => page.getByRole('spinbutton', { name: 'Marks for ' + name, exact: true });
async function openResultsEditor(page: Page) {
  await navigateTo(page, 'ADMIN', 'Results');
  await expect(heading(page, 'Result Management')).toBeVisible();
  await field(page, 'Select Completed Exam').selectOption('E2E-CROSS-EXAM');
  await expect(table(page, 'Student examination results')).toBeVisible();
}
async function saveResults(page: Page) {
  await button(page, 'Save Results').click();
  await expect(page.getByText('Results saved successfully.', { exact: true }).first()).toBeVisible();
  await expect(button(page, 'Save Results')).toBeDisabled();
}
async function checkTeacherResults(page: Page, score: number, grade: string, status: string, rate: string) {
  await expect(metric(page, 'Recorded Results')).toHaveText('2');
  await expect(metric(page, 'Pass Rate')).toHaveText(rate);
  const list = await openTable(page, 'TEACHER', 'Results', 'Student Results');
  await expect(list.locator('tbody tr')).toHaveCount(2);
  await expect(list.getByRole('row').filter({ has: page.getByRole('cell', { name: RAHUL, exact: true }) }).getByRole('cell'))
    .toHaveText([RAHUL, EXAM, score + '/100 · ' + score + '% · Grade ' + grade, status]);
  await expect(list.getByRole('row').filter({ has: page.getByRole('cell', { name: PRIYA, exact: true }) }).getByRole('cell'))
    .toHaveText([PRIYA, EXAM, '85/100 · 85% · Grade A', 'PASS']);
}
async function checkStudentResults(page: Page, score: number, grade: string, status: string) {
  await expect(metric(page, 'Passed Exams')).toHaveText(status === 'PASS' ? '1' : '0');
  await expect(metric(page, 'Overall Percentage')).toHaveText(score + '%');
  const list = await openTable(page, 'STUDENT', 'My Results', 'My Results');
  await expect(list.locator('tbody tr')).toHaveCount(1);
  await expect(list.locator('tbody td')).toHaveText([EXAM, score + '/100', score + '% · Grade ' + grade, status]);
  await button(page, 'My Report Card').click();
  await expect(heading(page, 'Student Report Card')).toBeVisible();
  const report = table(page, 'Student examination results');
  await expect(report.locator('tbody tr')).toHaveCount(1);
  await expect(report.locator('tbody td')).toHaveText([EXAM, 'Data Structures', score + ' / 100', score + '%', grade, status]);
  await expect(report).not.toContainText(PRIYA);
  await expect(page.getByText('Obtained Marks', { exact: true }).locator('xpath=following-sibling::p[1]')).toHaveText(String(score));
  await expect(page.getByText('Recorded Result Status', { exact: true }).locator('xpath=following-sibling::p[1]')).toHaveText(status);
}

test.describe('Cross-portal workflow regression (mock development mode)', () => {
  test.describe.configure({ timeout: 240_000 });

  test('Admin enrollment is reflected in the assigned Teacher roster and Student courses', async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    // Remove just one synthetic enrollment to establish the precondition.
    await page.evaluate(async () => {
      const path = '/src/mocks/enrollment.repository.ts';
      const { enrollmentRepository } = await import(/* @vite-ignore */ path);
      enrollmentRepository.enrollments = enrollmentRepository.enrollments.filter((item: { id: string }) => item.id !== 'EN002');
    });
    await signIn(page, 'STUDENT');
    await expect(metric(page, 'Enrolled Courses')).toHaveText('1');
    const before = await openTable(page, 'STUDENT', 'My Courses', 'My Courses');
    await expect(before.locator('tbody tr')).toHaveCount(1);
    await expect(before).not.toContainText('Web Development');
    await switchRole(page, 'TEACHER');
    const roster = await openTable(page, 'TEACHER', 'My Students', 'My Students');
    await expect(roster.locator('tbody tr')).toHaveCount(2);
    await expect(roster).not.toContainText('Web Development');
    await switchRole(page, 'ADMIN');
    await openTable(page, 'ADMIN', 'Enrollments', 'Enrollment records');
    await button(page, 'Enroll Student').click();
    await expect(heading(page, 'Create Enrollment')).toBeVisible();
    await field(page, 'Select Student').selectOption('ST001');
    await field(page, 'Select Course').selectOption('CR002');
    await field(page, 'Enrollment Date').fill(DATE);
    await field(page, 'Notes').fill('Private synthetic enrollment note');
    await button(page, 'Create Enrollment').click();
    await expect(heading(page, 'Enrollment Details')).toBeVisible();
    await switchRole(page, 'TEACHER');
    await openTable(page, 'TEACHER', 'My Students', 'My Students');
    await expect(roster.locator('tbody tr')).toHaveCount(3);
    await expect(roster.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Web Development', exact: true }) }).getByRole('cell'))
      .toHaveText([RAHUL, 'Web Development', 'Enrolled: ' + DATE, 'ACTIVE']);
    await switchRole(page, 'STUDENT');
    await expect(metric(page, 'Enrolled Courses')).toHaveText('2');
    const courses = await openTable(page, 'STUDENT', 'My Courses', 'My Courses');
    await expect(courses.locator('tbody tr')).toHaveCount(2);
    await expect(courses.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Web Development', exact: true }) }).getByRole('cell'))
      .toHaveText(['Web Development', 'Enrolled: ' + DATE, '2 subjects', 'ACTIVE']);
    await expect(courses).not.toContainText('Private synthetic enrollment note');
  });

  test('Attendance marking and correction propagate to both roles with different scoped rates', async ({ page }) => {
    await start(page, 'ADMIN');
    await openAttendanceEditor(page);
    await saveAttendance(page, [[RAHUL, 'PRESENT'], [PRIYA, 'ABSENT']]);
    await switchRole(page, 'TEACHER');
    await checkTeacherAttendance(page, '50%', 'PRESENT');
    await switchRole(page, 'STUDENT');
    await checkStudentAttendance(page, '100%', 'PRESENT');
    await switchRole(page, 'ADMIN');
    await openAttendanceEditor(page);
    await expect(field(page, 'Attendance for ' + RAHUL)).toHaveValue('PRESENT');
    await saveAttendance(page, [[RAHUL, 'ABSENT']]);
    await switchRole(page, 'TEACHER');
    await checkTeacherAttendance(page, '0%', 'ABSENT');
    await switchRole(page, 'STUDENT');
    await checkStudentAttendance(page, '0%', 'ABSENT');
  });

  test('Admin-created examination transitions from scheduled to ongoing to completed in both portals', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-17T00:00:00Z'));
    await start(page, 'ADMIN');
    await openTable(page, 'ADMIN', 'Exams', 'Examination records');
    await button(page, 'Create Exam').click();
    await expect(heading(page, 'Create Exam')).toBeVisible();
    await field(page, 'Course').selectOption('CR001');
    await field(page, 'Subject').selectOption('SB001');
    await field(page, 'Exam Type').selectOption('MIDTERM');
    await field(page, 'Exam Name').fill(EXAM);
    await field(page, 'Exam Date (IST)').fill(DAY);
    await field(page, 'Start Time (IST)').fill('10:00');
    await field(page, 'Duration (Minutes)').fill('60');
    await field(page, 'Total Marks').fill('100');
    await field(page, 'Passing Marks').fill('40');
    await field(page, 'Description').fill('Synthetic cross-portal workflow');
    await button(page, 'Create Exam').click();
    await expect(heading(page, 'Exam Details')).toBeVisible();
    await switchRole(page, 'TEACHER');
    await checkExam(page, 'TEACHER', 'SCHEDULED');
    await switchRole(page, 'STUDENT');
    await checkExam(page, 'STUDENT', 'SCHEDULED');
    // Sign out before advancing time to avoid expiring the mock access token.
    await logout(page);
    await page.clock.setFixedTime(new Date('2026-12-18T05:00:00Z'));
    await signIn(page, 'ADMIN');
    await transition(page, 'Start', 'ONGOING');
    await switchRole(page, 'TEACHER');
    await checkExam(page, 'TEACHER', 'ONGOING');
    await switchRole(page, 'STUDENT');
    await checkExam(page, 'STUDENT', 'ONGOING');
    await logout(page);
    await page.clock.setFixedTime(new Date('2026-12-18T05:30:00Z'));
    await signIn(page, 'ADMIN');
    await transition(page, 'Complete', 'COMPLETED');
    await switchRole(page, 'TEACHER');
    await checkExam(page, 'TEACHER', 'COMPLETED');
    await switchRole(page, 'STUDENT');
    await checkExam(page, 'STUDENT', 'COMPLETED');
  });

  test('Result entry and correction update Teacher class totals and only the signed-in Student report', async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    const stamp = '2026-12-10T09:00:00Z';
    const exam: Exam = { id: 'E2E-CROSS-EXAM', name: EXAM, courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM',
      examDate: '2026-12-10', startTime: '10:00', duration: 60, totalMarks: 100, passingMarks: 40,
      description: 'Synthetic completed exam', status: 'COMPLETED', createdAt: stamp, updatedAt: stamp };
    await page.evaluate(async input => {
      const path = '/src/mocks/exam.repository.ts';
      const { examRepository } = await import(/* @vite-ignore */ path);
      examRepository.exams.push(input);
    }, exam);
    await signIn(page, 'ADMIN');
    await openResultsEditor(page);
    await marks(page, RAHUL).fill('39');
    await marks(page, PRIYA).fill('85');
    await saveResults(page);
    await switchRole(page, 'TEACHER');
    await checkTeacherResults(page, 39, 'F', 'FAIL', '50%');
    await switchRole(page, 'STUDENT');
    await checkStudentResults(page, 39, 'F', 'FAIL');
    await switchRole(page, 'ADMIN');
    await openResultsEditor(page);
    await expect(marks(page, RAHUL)).toHaveValue('39');
    await expect(marks(page, PRIYA)).toHaveValue('85');
    await marks(page, RAHUL).fill('40');
    await saveResults(page);
    await switchRole(page, 'TEACHER');
    await checkTeacherResults(page, 40, 'D', 'PASS', '100%');
    await switchRole(page, 'STUDENT');
    await checkStudentResults(page, 40, 'D', 'PASS');
    await logout(page);
    await expectPath(page, ROUTES.LOGIN);
    await expect(table(page, 'Student examination results')).toHaveCount(0);
  });
});
