import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Attendance, AttendanceStatus } from '../../../src/features/attendance/types/attendance.types';
import type { Exam, ExamStatus } from '../../../src/features/exams/types/exam.types';
import type { Result, ResultStatus } from '../../../src/features/results/types/result.types';

const STAMP = '2026-12-10T09:00:00Z';
const LABELS = {
  'Assigned Courses': '2', 'Total Subjects': '4', 'Total Students': '2',
  'Total Exams': '0', 'Scheduled Exams': '0', 'Recorded Results': '0',
  'Attendance Rate': 'N/A', 'Pass Rate': 'N/A',
};
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const metric = (page: Page, name: string) => page.getByText(name, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
const card = (page: Page, name: string) => heading(page, name).locator('../..');
const courses = (page: Page) => card(page, 'My Assigned Courses');
const schedule = (page: Page) => card(page, 'Scheduled Examinations');
const courseRow = (page: Page, name: string) => courses(page).getByText(name, { exact: true }).locator('../..');
const examRow = (page: Page, name: string) => schedule(page).getByText(name, { exact: true }).locator('../..');
const dashboardError = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load teacher dashboard' });

async function ready(page: Page) {
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
  await expect(courses(page)).toBeVisible();
  await expect(schedule(page)).toBeVisible();
}
async function expectMetrics(page: Page, overrides: Partial<Record<keyof typeof LABELS, string>> = {}) {
  for (const [label, value] of Object.entries({ ...LABELS, ...overrides })) {
    await expect(metric(page, label)).toHaveText(value);
  }
}
async function signIn(page: Page, role: Role) {
  await expectLoginPage(page);
  const credentials = credentialsFor(role);
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await button(page, 'Sign In').click();
  await expectDashboard(page, role);
}
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}

interface Fixture {
  coursePatches?: (Partial<Course> & Pick<Course, 'id'>)[];
  extraSubjects?: Subject[];
  extraEnrollments?: Enrollment[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  attendance?: Attendance[];
  exams?: Exam[];
  results?: Result[];
  teacherState?: 'INACTIVE' | 'MISSING';
}
async function applyFixture(page: Page, fixture: Fixture) {
  // Only the isolated browser's in-memory development repositories are seeded.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const attendancePath = '/src/mocks/attendance.repository.ts';
    const examPath = '/src/mocks/exam.repository.ts';
    const resultPath = '/src/mocks/result.repository.ts';
    const teacherPath = '/src/mocks/teacher.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { attendanceRepository } = await import(/* @vite-ignore */ attendancePath);
    const { examRepository } = await import(/* @vite-ignore */ examPath);
    const { resultRepository } = await import(/* @vite-ignore */ resultPath);
    const { teacherRepository } = await import(/* @vite-ignore */ teacherPath);
    for (const patch of input.coursePatches ?? []) {
      const item = academicRepository.courses.find((c: Course) => c.id === patch.id);
      if (!item) throw new Error('Course fixture not found: ' + patch.id);
      Object.assign(item, patch);
    }
    academicRepository.subjects.push(...(input.extraSubjects ?? []));
    enrollmentRepository.enrollments.push(...(input.extraEnrollments ?? []));
    for (const patch of input.enrollmentPatches ?? []) {
      const item = enrollmentRepository.enrollments.find((e: Enrollment) => e.id === patch.id);
      if (!item) throw new Error('Enrollment fixture not found: ' + patch.id);
      Object.assign(item, patch);
    }
    attendanceRepository.records.push(...(input.attendance ?? []));
    examRepository.exams.push(...(input.exams ?? []));
    resultRepository.results.push(...(input.results ?? []));
    const teacher = teacherRepository.teachers.find((item: { id: string }) => item.id === 'TCH001');
    if (!teacher) throw new Error('Teacher fixture not found');
    if (input.teacherState === 'INACTIVE') teacher.status = 'INACTIVE';
    if (input.teacherState === 'MISSING') {
      teacherRepository.teachers = teacherRepository.teachers.filter((item: { id: string }) => item.id !== 'TCH001');
    }
  }, fixture);
}
async function openSeeded(page: Page, fixture: Fixture) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await applyFixture(page, fixture);
  await signIn(page, 'TEACHER');
  await ready(page);
}
function exam(id: string, status: ExamStatus, overrides: Partial<Exam> = {}): Exam {
  return {
    id, name: id, courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM',
    examDate: '2026-12-18', startTime: '10:00', duration: 60, totalMarks: 100,
    passingMarks: 40, description: 'Synthetic teacher dashboard E2E',
    status, createdAt: STAMP, updatedAt: STAMP, ...overrides,
  };
}
function attendance(id: string, status: AttendanceStatus, overrides: Partial<Attendance> = {}): Attendance {
  return {
    id, studentId: 'ST001', enrollmentId: 'EN001', subjectId: 'SB001',
    date: '2026-12-10', remarks: '', status, createdAt: STAMP, updatedAt: STAMP, ...overrides,
  };
}
function result(id: string, status: ResultStatus, overrides: Partial<Result> = {}): Result {
  const marks = status === 'PASS' ? 80 : 30;
  return {
    id, studentId: 'ST001', enrollmentId: 'EN001', examId: 'E2E-COMPLETE',
    marksObtained: marks, totalMarks: 100, passingMarks: 40, remarks: '',
    percentage: marks, grade: status === 'PASS' ? 'A' : 'F', status,
    createdAt: STAMP, updatedAt: STAMP, ...overrides,
  };
}
const FOREIGN_SUBJECT: Subject = {
  id: 'E2E-SB-FOREIGN', name: 'Unassigned Mathematics Subject', code: 'E2E-MATH',
  courseId: 'CR003', credits: 3, status: 'ACTIVE', description: 'Synthetic foreign subject',
  createdAt: STAMP, updatedAt: STAMP,
};
const FOREIGN_ENROLLMENT: Enrollment = {
  id: 'E2E-EN-FOREIGN', studentId: 'ST003', courseId: 'CR003',
  status: 'ACTIVE', enrollmentDate: '2026-12-01', notes: '',
  createdAt: STAMP, updatedAt: STAMP,
};
const COMPLETED_EXAMS = [
  exam('E2E-COMPLETE', 'COMPLETED'),
  exam('E2E-COMPLETE-WEB', 'COMPLETED', { courseId: 'CR002', subjectId: 'SB003' }),
];

test('maps the real demo teacher sign-in to the profile and renders all eight metrics', async ({ teacherPage: page }) => {
  await ready(page);
  await expect(page.getByText('Manage your assigned academic resources.', { exact: true })).toBeVisible();
  await expectMetrics(page);
  await expect(heading(page, 'Admin Dashboard')).toHaveCount(0);
});

test('shows both assigned courses, course codes, subject counts and active status', async ({ teacherPage: page }) => {
  await ready(page);
  for (const [name, code] of [['Computer Science', 'CS101'], ['Web Development', 'WD101']]) {
    const record = courseRow(page, name);
    await expect(record).toContainText(code + ' · 2 subjects');
    await expect(record.getByText('ACTIVE', { exact: true })).toBeVisible();
  }
  await expect(courses(page).getByText('Mathematics', { exact: true })).toHaveCount(0);
  await expect(schedule(page).getByText('No scheduled examinations.', { exact: true })).toBeVisible();
});

test('counts distinct students rather than duplicate active enrollments', async ({ teacherPage: page }) => {
  await ready(page);
  // Rahul is enrolled in both owned courses, Priya in one.
  await expectMetrics(page, { 'Total Students': '2' });
  await navigateTo(page, 'TEACHER', 'My Students');
  const table = page.getByRole('table', { name: 'My Students', exact: true });
  await expect(table.getByRole('row').filter({ has: page.getByText('Rahul Sharma', { exact: true }) })).toHaveCount(2);
  await expect(table.getByRole('row').filter({ has: page.getByText('Priya Patel', { exact: true }) })).toHaveCount(1);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await ready(page);
  await expectMetrics(page, { 'Total Students': '2' });
});

test('excludes completed, cancelled and other-teacher enrollments from distinct student totals', async ({ page }) => {
  await openSeeded(page, {
    enrollmentPatches: [{ id: 'EN002', status: 'CANCELLED' }, { id: 'EN003', status: 'COMPLETED' }],
    extraEnrollments: [FOREIGN_ENROLLMENT],
  });
  await expectMetrics(page, { 'Total Students': '1' });
});

test('shows an assigned inactive course with its actual status', async ({ page }) => {
  // Current service includes all assigned courses, including inactive ones.
  await openSeeded(page, { coursePatches: [{ id: 'CR002', status: 'INACTIVE' }] });
  await expect(courseRow(page, 'Web Development').getByText('INACTIVE', { exact: true })).toBeVisible();
  await expect(courseRow(page, 'Computer Science').getByText('ACTIVE', { exact: true })).toBeVisible();
  await expectMetrics(page);
});

test('counts additional assigned subjects but excludes another teacher’s subjects', async ({ page }) => {
  await openSeeded(page, {
    extraSubjects: [FOREIGN_SUBJECT, { ...FOREIGN_SUBJECT, id: 'E2E-OWNED-SUBJECT', code: 'OWN101', name: 'Owned Extra Subject', courseId: 'CR001' }],
  });
  await expectMetrics(page, { 'Total Subjects': '5' });
  await expect(courseRow(page, 'Computer Science')).toContainText('CS101 · 3 subjects');
  await expect(courseRow(page, 'Web Development')).toContainText('WD101 · 2 subjects');
});

test('shows zero totals and both empty sections when no courses are assigned', async ({ page }) => {
  await openSeeded(page, {
    coursePatches: [{ id: 'CR001', teacherId: 'TCH002' }, { id: 'CR002', teacherId: 'TCH002' }],
    exams: [exam('Former owned exam', 'SCHEDULED')],
    attendance: [attendance('formerly-owned', 'PRESENT')],
  });
  await expectMetrics(page, { 'Assigned Courses': '0', 'Total Subjects': '0', 'Total Students': '0' });
  await expect(courses(page).getByText('No courses assigned.', { exact: true })).toBeVisible();
  await expect(schedule(page).getByText('No scheduled examinations.', { exact: true })).toBeVisible();
  await expect(courses(page).getByText('Computer Science', { exact: true })).toHaveCount(0);
});

test('counts all owned exam statuses but lists only correctly related scheduled examinations', async ({ page }) => {
  await openSeeded(page, {
    extraSubjects: [FOREIGN_SUBJECT],
    exams: [
      exam('Owned Scheduled Data Structures', 'SCHEDULED'),
      exam('Owned Scheduled React', 'SCHEDULED', { courseId: 'CR002', subjectId: 'SB003', startTime: '14:00' }),
      exam('Owned Completed', 'COMPLETED'),
      exam('Owned Ongoing', 'ONGOING'),
      exam('Owned Cancelled', 'CANCELLED'),
      exam('Foreign Scheduled', 'SCHEDULED', { courseId: 'CR003', subjectId: FOREIGN_SUBJECT.id }),
      exam('Mismatched Subject', 'SCHEDULED', { courseId: 'CR001', subjectId: 'SB003' }),
      exam('Missing Subject', 'SCHEDULED', { subjectId: 'missing' }),
    ],
  });
  await expectMetrics(page, { 'Total Exams': '5', 'Scheduled Exams': '2' });
  await expect(examRow(page, 'Owned Scheduled Data Structures')).toContainText('Computer Science');
  await expect(examRow(page, 'Owned Scheduled Data Structures')).toContainText('2026-12-18 · 10:00 IST');
  await expect(examRow(page, 'Owned Scheduled React')).toContainText('Web Development');
  await expect(examRow(page, 'Owned Scheduled React')).toContainText('2026-12-18 · 14:00 IST');
  await expect(schedule(page).getByText('Scheduled', { exact: true })).toHaveCount(2);
  for (const hidden of ['Owned Completed', 'Owned Ongoing', 'Owned Cancelled', 'Foreign Scheduled', 'Mismatched Subject', 'Missing Subject']) {
    await expect(schedule(page).getByText(hidden, { exact: true })).toHaveCount(0);
  }
});

test('shows no scheduled examinations when all assigned exams are terminal or ongoing', async ({ page }) => {
  await openSeeded(page, { exams: [exam('Completed', 'COMPLETED'), exam('Cancelled', 'CANCELLED'), exam('Ongoing', 'ONGOING')] });
  await expectMetrics(page, { 'Total Exams': '3' });
  await expect(schedule(page).getByText('No scheduled examinations.', { exact: true })).toBeVisible();
});

test('calculates attendance using PRESENT and LATE, excludes EXCUSED, rounds to two decimals', async ({ page }) => {
  await openSeeded(page, {
    attendance: [
      attendance('P', 'PRESENT'),
      attendance('L', 'LATE', { enrollmentId: 'EN002', subjectId: 'SB003' }),
      attendance('A', 'ABSENT', { enrollmentId: 'EN003', studentId: 'ST002', subjectId: 'SB002' }),
      attendance('X', 'EXCUSED', { date: '2026-12-11' }),
    ],
  });
  await expectMetrics(page, { 'Attendance Rate': '66.67%' });
});

for (const [name, records, rate] of [
  ['all absent', [attendance('A', 'ABSENT')], '0%'],
  ['all attended', [attendance('P', 'PRESENT'), attendance('L', 'LATE', { date: '2026-12-11' })], '100%'],
  ['all excused', [attendance('X', 'EXCUSED')], 'N/A'],
] as const) {
  test(`attendance rate handles ${name}`, async ({ page }) => {
    await openSeeded(page, { attendance: [...records] });
    await expectMetrics(page, { 'Attendance Rate': rate });
  });
}

test('ignores foreign attendance and broken enrollment, student and subject relationships', async ({ page }) => {
  await openSeeded(page, {
    extraSubjects: [FOREIGN_SUBJECT], extraEnrollments: [FOREIGN_ENROLLMENT],
    attendance: [
      attendance('VALID', 'PRESENT'),
      attendance('FOREIGN', 'ABSENT', { studentId: 'ST003', enrollmentId: FOREIGN_ENROLLMENT.id, subjectId: FOREIGN_SUBJECT.id }),
      attendance('WRONG-STUDENT', 'ABSENT', { studentId: 'ST002' }),
      attendance('WRONG-COURSE', 'ABSENT', { subjectId: 'SB003' }),
      attendance('NO-ENROLLMENT', 'ABSENT', { enrollmentId: 'missing' }),
      attendance('NO-SUBJECT', 'ABSENT', { subjectId: 'missing' }),
    ],
  });
  await expectMetrics(page, { 'Attendance Rate': '100%' });
});

test('preserves historical coursework statistics for a completed enrollment', async ({ page }) => {
  await openSeeded(page, {
    enrollmentPatches: [{ id: 'EN003', status: 'COMPLETED' }],
    attendance: [attendance('HISTORICAL-ATTENDANCE', 'PRESENT', { studentId: 'ST002', enrollmentId: 'EN003' })],
    exams: COMPLETED_EXAMS,
    results: [result('HISTORICAL-RESULT', 'PASS', { studentId: 'ST002', enrollmentId: 'EN003' })],
  });
  await expectMetrics(page, { 'Total Students': '1', 'Total Exams': '2', 'Recorded Results': '1', 'Attendance Rate': '100%', 'Pass Rate': '100%' });
});

test('counts recorded results and calculates pass rate across owned examinations', async ({ page }) => {
  await openSeeded(page, {
    exams: COMPLETED_EXAMS,
    results: [
      result('PASS-CS', 'PASS'),
      result('FAIL-CS', 'FAIL', { studentId: 'ST002', enrollmentId: 'EN003' }),
      result('PASS-WEB', 'PASS', { examId: 'E2E-COMPLETE-WEB', enrollmentId: 'EN002' }),
    ],
  });
  await expectMetrics(page, { 'Total Exams': '2', 'Recorded Results': '3', 'Pass Rate': '66.67%' });
});

for (const [status, rate] of [['PASS', '100%'], ['FAIL', '0%']] as const) {
  test(`pass rate handles an all-${status} dataset`, async ({ page }) => {
    await openSeeded(page, { exams: COMPLETED_EXAMS, results: [result('ONLY', status)] });
    await expectMetrics(page, { 'Total Exams': '2', 'Recorded Results': '1', 'Pass Rate': rate });
  });
}

test('excludes results from other teachers and invalid exam/enrollment/student relationships', async ({ page }) => {
  await openSeeded(page, {
    extraSubjects: [FOREIGN_SUBJECT], extraEnrollments: [FOREIGN_ENROLLMENT],
    exams: [...COMPLETED_EXAMS, exam('FOREIGN-EXAM', 'COMPLETED', { courseId: 'CR003', subjectId: FOREIGN_SUBJECT.id }), exam('INVALID-EXAM', 'COMPLETED', { courseId: 'CR001', subjectId: 'SB003' })],
    results: [
      result('VALID-RESULT', 'PASS'),
      result('WRONG-STUDENT', 'FAIL', { studentId: 'ST002' }),
      result('WRONG-COURSE', 'FAIL', { enrollmentId: 'EN002' }),
      result('UNKNOWN-EXAM', 'FAIL', { examId: 'missing' }),
      result('UNKNOWN-ENROLLMENT', 'FAIL', { enrollmentId: 'missing' }),
      result('FOREIGN-RESULT', 'FAIL', { examId: 'FOREIGN-EXAM', studentId: 'ST003', enrollmentId: FOREIGN_ENROLLMENT.id }),
      result('INVALID-RESULT', 'FAIL', { examId: 'INVALID-EXAM' }),
    ],
  });
  await expectMetrics(page, { 'Total Exams': '2', 'Recorded Results': '1', 'Pass Rate': '100%' });
});

for (const [label, target] of [
  ['My Courses', 'My Courses'], ['My Students', 'My Students'],
  ['Attendance', 'Student Attendance'], ['Exams', 'My Examinations'], ['Results', 'Student Results'],
] as const) {
  test(`teacher navigation opens ${label} and returns to dashboard`, async ({ teacherPage: page }) => {
    await ready(page);
    await navigateTo(page, 'TEACHER', label);
    await expect(heading(page, target)).toBeVisible();
    await navigateTo(page, 'TEACHER', 'Dashboard');
    await ready(page);
    await expectMetrics(page);
  });
}

test('reflects an actual admin course assignment after logout and teacher sign-in in the same SPA', async ({ teacherPage: page }) => {
  await ready(page);
  await expectMetrics(page);
  await logout(page);
  await signIn(page, 'ADMIN');
  await navigateTo(page, 'ADMIN', 'Courses');
  await expect(heading(page, 'Course Management')).toBeVisible();
  await button(page, 'Add Course').click();
  await page.getByLabel('Course Code').fill('E2E-TEACHER-101');
  await page.getByLabel('Course Name').fill('Teacher Dashboard Assigned Course');
  await page.getByLabel('Assign Teacher').selectOption('TCH001');
  await page.getByLabel('Description').fill('Synthetic cross-portal test');
  await button(page, 'Create Course').click();
  await expect(heading(page, 'Course Details')).toBeVisible();
  await logout(page);
  // Do not reload: a full page load resets the local mock repositories.
  await signIn(page, 'TEACHER');
  await ready(page);
  await expectMetrics(page, { 'Assigned Courses': '3' });
  await expect(courseRow(page, 'Teacher Dashboard Assigned Course')).toContainText('E2E-TEACHER-101 · 0 subjects');
});

test('reflects an actual reassignment to another teacher and removes the prior course', async ({ teacherPage: page }) => {
  await ready(page);
  await logout(page);
  await signIn(page, 'ADMIN');
  await navigateTo(page, 'ADMIN', 'Courses');
  const record = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'CS101', exact: true }) });
  await record.getByRole('button', { name: 'Edit Course', exact: true }).click();
  await page.getByLabel('Assign Teacher').selectOption('TCH002');
  await button(page, 'Update Course').click();
  await expect(heading(page, 'Course Details')).toBeVisible();
  await logout(page);
  await signIn(page, 'TEACHER');
  await ready(page);
  await expectMetrics(page, { 'Assigned Courses': '1', 'Total Subjects': '2', 'Total Students': '1' });
  await expect(courses(page).getByText('Computer Science', { exact: true })).toHaveCount(0);
  await expect(courseRow(page, 'Web Development')).toBeVisible();
});

for (const state of ['INACTIVE', 'MISSING'] as const) {
  test(`denies dashboard data for a ${state.toLowerCase()} linked teacher profile`, async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await applyFixture(page, { teacherState: state });
    await signIn(page, 'TEACHER');
    await expect(dashboardError(page)).toContainText('No active teacher profile linked to this account.');
    await expect(heading(page, 'My Assigned Courses')).toHaveCount(0);
    await expect(metric(page, 'Assigned Courses')).toHaveCount(0);
  });
}

test('shows the loader while the initial dashboard query is pending', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    let resolve: () => void = () => {};
    const gate = new Promise<void>(done => { resolve = done; });
    const original = teacherPortalService.getDashboard.bind(teacherPortalService);
    teacherPortalService.getDashboard = async () => {
      await gate;
      teacherPortalService.getDashboard = original;
      return original();
    };
    Object.assign(window, { __releaseTeacherDashboardE2E: resolve });
  });
  await signIn(page, 'TEACHER');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(heading(page, 'My Assigned Courses')).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseTeacherDashboardE2E?: () => void }).__releaseTeacherDashboardE2E?.());
  await ready(page);
  await expectMetrics(page);
});

test('initial mock-service failure shows ErrorState and recovers with Try Again', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  // Keep the synthetic error active until observed; a window-focus refetch
  // must not accidentally consume a one-shot error before the assertion.
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getDashboard.bind(teacherPortalService);
    teacherPortalService.getDashboard = async () => { throw new Error('Synthetic teacher dashboard failure'); };
    Object.assign(window, { __restoreTeacherDashboardE2E: () => { teacherPortalService.getDashboard = original; } });
  });
  await signIn(page, 'TEACHER');
  await expect(dashboardError(page)).toContainText('Synthetic teacher dashboard failure');
  await expect(heading(page, 'My Assigned Courses')).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreTeacherDashboardE2E?: () => void }).__restoreTeacherDashboardE2E?.());
  await dashboardError(page).getByRole('button', { name: 'Try Again', exact: true }).click();
  await ready(page);
  await expectMetrics(page);
});

test('displays teacher dashboard on a 390px viewport and supports mobile navigation', async ({ teacherPage: page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await expectMetrics(page);
  await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(button(page, 'Open navigation menu')).toBeVisible();
  await navigateTo(page, 'TEACHER', 'My Courses');
  await expect(heading(page, 'My Courses')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    try { await teacherPortalService.getDashboard(); return null; }
    catch (e) {
      const error = e as { code: string; statusCode: number };
      return { code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}

test('redirects anonymous dashboard access and denies direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.TEACHER.DASHBOARD);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});

test('denies ADMIN access to the teacher dashboard route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.DASHBOARD);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(heading(page, 'My Assigned Courses')).toHaveCount(0);
  await expectServiceDenied(page);
});

test('denies STUDENT access to the teacher dashboard route and mock service', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.DASHBOARD);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(heading(page, 'My Assigned Courses')).toHaveCount(0);
  await expectServiceDenied(page);
});
