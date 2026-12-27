import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import type { AdminDashboardData } from '../../../src/features/dashboard/types/dashboard.types';

const INITIAL = {
  'Total Students': '1,250',
  'Total Teachers': '48',
  'Total Courses': '24',
  'Total Subjects': '86',
  'Active Enrollments': '1,180',
  'Attendance Rate': '96%',
};
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const statistics = (page: Page) => page.getByRole('region', { name: 'Dashboard statistics', exact: true });
const analytics = (page: Page) => page.getByRole('region', { name: 'Academic analytics', exact: true });
const card = (page: Page, name: string) => heading(page, name).locator('../..');
const studentTable = (page: Page) => page.getByRole('table', { name: 'Recently registered students', exact: true });
const studentRow = (page: Page, id: string) => studentTable(page).getByRole('row').filter({ has: page.getByText(id, { exact: true }) });
const metric = (page: Page, name: string) =>
  statistics(page).getByText(name, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
const refresh = (page: Page) => button(page, 'Refresh');
const refreshedAt = (page: Page) => page.getByText(/^Last refreshed:/);
const chart = (page: Page, name: string) => card(page, name);
const tooltip = (page: Page, name: string) => chart(page, name).locator('.recharts-tooltip-wrapper');

async function ready(page: Page) {
  await expect(heading(page, 'Admin Dashboard')).toBeVisible();
  await expect(statistics(page)).toBeVisible();
  await expect(refresh(page)).toBeEnabled();
}
async function expectMetrics(page: Page, expected: Record<string, string> = INITIAL) {
  for (const [label, value] of Object.entries(expected)) {
    await expect(metric(page, label)).toHaveText(value);
  }
}
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}
async function loginWithSetup(page: Page, setup: (p: Page) => Promise<void>) {
  // Install isolated mock behavior before the real demo sign-in loads the dashboard.
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await setup(page);
  const credentials = credentialsFor('ADMIN');
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await button(page, 'Sign In').click();
  await expectDashboard(page, 'ADMIN');
  await expect(heading(page, 'Admin Dashboard')).toBeVisible();
}
async function replaceDashboardFixture(page: Page, updates: Partial<AdminDashboardData>) {
  // Dashboard data is a separate static fixture, not derived from CRUD repositories.
  await page.evaluate(async value => {
    const path = '/src/features/dashboard/mocks/dashboard.mock.ts';
    const { dashboardMock } = await import(/* @vite-ignore */ path);
    Object.assign(dashboardMock, value);
  }, updates);
}
async function failOnce(page: Page) {
  await page.evaluate(async () => {
    const path = '/src/features/dashboard/services/dashboard.service.ts';
    const { dashboardService } = await import(/* @vite-ignore */ path);
    const original = dashboardService.getAdminDashboard.bind(dashboardService);
    dashboardService.getAdminDashboard = async () => {
      dashboardService.getAdminDashboard = original;
      throw new Error('Synthetic dashboard loading failure');
    };
  });
}
async function delayOnce(page: Page) {
  await page.evaluate(async () => {
    const path = '/src/features/dashboard/services/dashboard.service.ts';
    const { dashboardService } = await import(/* @vite-ignore */ path);
    const original = dashboardService.getAdminDashboard.bind(dashboardService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    dashboardService.getAdminDashboard = async (signal?: AbortSignal) => {
      await gate;
      dashboardService.getAdminDashboard = original;
      return original(signal);
    };
    Object.assign(window, { __releaseDashboardE2E: release });
  });
}
async function release(page: Page) {
  await page.evaluate(() => {
    (window as Window & { __releaseDashboardE2E?: () => void }).__releaseDashboardE2E?.();
  });
}

test.describe('Admin dashboard (development mocks)', () => {
  test.beforeEach(async ({ adminPage: page }) => {
    await ready(page);
  });

  test('shows the demo welcome, synthetic warning and all six summary metrics', async ({ adminPage: page }) => {
    await expect(page.getByText('Welcome back, Demo Administrator.', { exact: true })).toBeVisible();
    await expect(page.getByText('Development dashboard — synthetic data only.', { exact: true })).toBeVisible();
    await expectMetrics(page);
    for (const description of [
      'Registered students', 'Registered teachers', 'Available courses',
      'Academic subjects', 'Current enrollments', 'Overall recorded attendance',
    ]) {
      await expect(statistics(page).getByText(description, { exact: true })).toBeVisible();
    }
    await expect(refreshedAt(page)).toBeVisible();
  });

  test('renders a bar for each of the twelve monthly enrollment points', async ({ adminPage: page }) => {
    const enrollment = chart(page, 'Monthly Enrollments');
    await expect(analytics(page).getByRole('heading', { name: 'Monthly Enrollments' })).toBeVisible();
    await expect(enrollment.getByRole('application')).toBeVisible();
    await expect(enrollment.locator('.recharts-bar-rectangle')).toHaveCount(12);
    await expect(enrollment.getByText('Jan', { exact: true })).toBeVisible();
    await expect(enrollment.getByText('Dec', { exact: true })).toBeVisible();
  });

  test('shows exact monthly enrollment values in the chart tooltip', async ({ adminPage: page }) => {
    const enrollment = chart(page, 'Monthly Enrollments');
    const bars = enrollment.locator('.recharts-bar-rectangle path');
    await expect(bars).toHaveCount(12);
    // Recharts animates geometry. Wait for the actual August bar to be nonzero.
    await expect.poll(async () => (await bars.nth(7).boundingBox())?.height ?? 0).toBeGreaterThan(10);
    await bars.nth(7).hover();
    await expect(tooltip(page, 'Monthly Enrollments')).toContainText('Aug');
    await expect(tooltip(page, 'Monthly Enrollments')).toContainText('Enrollments');
    await expect(tooltip(page, 'Monthly Enrollments')).toContainText('150');
  });

  test('renders the four student distribution sectors and all category legends', async ({ adminPage: page }) => {
    const distribution = chart(page, 'Student Distribution');
    await expect(distribution.getByRole('application')).toBeVisible();
    await expect(distribution.locator('.recharts-pie-sector')).toHaveCount(4);
    for (const category of ['Computer Science', 'Information Technology', 'Electronics', 'Mechanical']) {
      await expect(distribution.getByText(category, { exact: true })).toBeVisible();
    }
  });

  test('renders attendance overview with present, absent and late sectors', async ({ adminPage: page }) => {
    const attendance = chart(page, 'Attendance Overview');
    await expect(attendance.getByRole('application')).toBeVisible();
    await expect(attendance.locator('.recharts-pie-sector')).toHaveCount(3);
    for (const category of ['Present', 'Absent', 'Late']) {
      await expect(attendance.getByText(category, { exact: true })).toBeVisible();
    }
  });

  test('renders two result bars per subject and pass/failure legends', async ({ adminPage: page }) => {
    const performance = chart(page, 'Exam Performance');
    await expect(performance.getByRole('application')).toBeVisible();
    await expect(performance.locator('.recharts-bar-rectangle')).toHaveCount(10);
    for (const category of ['Mathematics', 'Physics', 'Chemistry', 'English', 'Programming', 'Passed', 'Failed']) {
      await expect(performance.getByText(category, { exact: true })).toBeVisible();
    }
  });

  test('renders recent student names, courses, IDs, status and registration dates', async ({ adminPage: page }) => {
    await expect(studentTable(page).getByRole('columnheader')).toHaveText(['Student', 'Course', 'Status', 'Registered']);
    await expect(studentTable(page).locator('tbody tr')).toHaveCount(4);
    for (const [id, name, course, status, date] of [
      ['ST001', 'Rahul Sharma', 'Computer Science', 'ACTIVE', '2026-12-12'],
      ['ST002', 'Priya Patel', 'Information Technology', 'ACTIVE', '2026-12-11'],
      ['ST003', 'Amit Verma', 'Electronics', 'ACTIVE', '2026-12-10'],
      ['ST004', 'Sneha Gupta', 'Mechanical', 'INACTIVE', '2026-12-09'],
    ]) {
      const record = studentRow(page, id);
      await expect(record).toContainText(name);
      await expect(record.getByRole('cell', { name: course, exact: true })).toBeVisible();
      await expect(record.getByRole('cell', { name: status, exact: true })).toBeVisible();
      await expect(record.getByRole('cell', { name: date, exact: true })).toBeVisible();
    }
    await expect(studentTable(page).locator('tbody tr').first()).toContainText('Rahul Sharma');
  });

  test('shows the fixture exam schedule with names, subjects and dates', async ({ adminPage: page }) => {
    const exams = card(page, 'Upcoming Exams');
    await expect(exams.locator('time')).toHaveText(['2026-12-18', '2026-12-20', '2026-12-22']);
    for (const [name, subject, date] of [
      ['Semester Examination', 'Mathematics', '2026-12-18'],
      ['Internal Assessment', 'Programming', '2026-12-20'],
      ['Practical Examination', 'Physics', '2026-12-22'],
    ]) {
      const record = exams.getByText(name, { exact: true }).locator('../..');
      await expect(record).toContainText(subject);
      await expect(record.locator('time')).toHaveAttribute('datetime', date);
    }
  });

  test('renders all four recent activities and formats timestamps in IST', async ({ adminPage: page }) => {
    const activities = card(page, 'Recent Activities');
    await expect(activities.locator('time')).toHaveCount(4);
    for (const [name, description, timestamp] of [
      ['New student registered', 'Rahul Sharma joined Computer Science.', '12/12/2026, 10:30:00 am'],
      ['Course created', 'Advanced Programming course added.', '12/12/2026, 9:15:00 am'],
      ['Exam scheduled', 'Mathematics examination scheduled.', '11/12/2026, 2:00:00 pm'],
      ['Enrollment completed', 'New course enrollment confirmed.', '11/12/2026, 11:00:00 am'],
    ]) {
      const record = activities.getByText(name, { exact: true }).locator('..');
      await expect(record).toContainText(description);
      await expect(record.locator('time')).toHaveText(timestamp);
    }
  });

  // The creation view for course/exam/enrollment belongs inside the existing
  // list route. These assertions intentionally catch broken /create URLs.
  for (const [action, path, targetHeading, cancelPath, cancelHeading] of [
    ['Add Student', '/admin/students/create', 'Create Student', ROUTES.ADMIN.STUDENTS, 'Student Management'],
    ['Add Teacher', '/admin/teachers/create', 'Create Teacher', ROUTES.ADMIN.TEACHERS, 'Teacher Management'],
    ['Create Course', ROUTES.ADMIN.COURSES, 'Create Course', ROUTES.ADMIN.COURSES, 'Course Management'],
    ['Schedule Exam', ROUTES.ADMIN.EXAMS, 'Create Exam', ROUTES.ADMIN.EXAMS, 'Exam Management'],
    ['Create Enrollment', ROUTES.ADMIN.ENROLLMENTS, 'Create Enrollment', ROUTES.ADMIN.ENROLLMENTS, 'Enrollment Management'],
  ]) {
    test(`Quick Action: ${action} opens the creation form and Cancel returns to the list`, async ({ adminPage: page }) => {
      const shortcut = card(page, 'Quick Actions').getByRole('button', { name: action, exact: true });
      await expect(shortcut).toBeEnabled();
      await shortcut.click();
      await expect(heading(page, targetHeading)).toBeVisible();
      await expectPath(page, path);
      await expect(page.locator('form')).toBeVisible();
      await button(page, 'Cancel').click();
      await expect(heading(page, cancelHeading)).toBeVisible();
      await expectPath(page, cancelPath);
      // Return through navigation and ensure the shortcut works again.
      await navigateTo(page, 'ADMIN', 'Dashboard');
      await ready(page);
      await card(page, 'Quick Actions').getByRole('button', { name: action, exact: true }).click();
      await expect(heading(page, targetHeading)).toBeVisible();
    });
  }

  test('Quick Action: Mark Attendance opens the existing attendance page', async ({ adminPage: page }) => {
    await card(page, 'Quick Actions').getByRole('button', { name: 'Mark Attendance', exact: true }).click();
    await expectPath(page, ROUTES.ADMIN.ATTENDANCE);
    await expect(heading(page, 'Attendance Management')).toBeVisible();
  });

  test('refreshes the fixture data and last-refreshed timestamp after fetching', async ({ adminPage: page }) => {
    const before = await refreshedAt(page).textContent();
    // Advance only a few seconds, safely inside the already-authenticated demo session.
    const future = await page.evaluate(() => Date.now() + 5000);
    await page.clock.setFixedTime(new Date(future));
    await replaceDashboardFixture(page, {
      summary: { totalStudents: 123456, totalTeachers: 52, totalCourses: 26, totalSubjects: 91, activeEnrollments: 1200, attendanceRate: 97.5 },
      recentStudents: [{ id: 'E2E-ST', name: 'Synthetic New Student', course: 'Computer Science', status: 'ACTIVE', registeredAt: '2026-12-15' }],
      monthlyEnrollments: [{ month: 'Jan', enrollments: 321 }],
      studentDistribution: [{ name: 'Synthetic Program', value: 25 }],
      attendance: { present: 975, absent: 15, late: 10 },
      examPerformance: [{ subject: 'Synthetic Subject', passed: 95, failed: 5 }],
      upcomingExams: [{ id: 'E2E-EX', name: 'Synthetic New Exam', subject: 'Synthetic Subject', date: '2026-12-27' }],
      recentActivities: [{ id: 'E2E-ACT', title: 'Synthetic New Activity', description: 'Fixture refresh only.', createdAt: '2026-12-16T10:00:00Z', type: 'EXAM' }],
    });
    await expectMetrics(page);
    await refresh(page).click();
    await expectMetrics(page, {
      'Total Students': '1,23,456', 'Total Teachers': '52', 'Total Courses': '26',
      'Total Subjects': '91', 'Active Enrollments': '1,200', 'Attendance Rate': '97.5%',
    });
    await expect(studentTable(page).locator('tbody tr')).toHaveCount(1);
    await expect(studentRow(page, 'E2E-ST')).toContainText('Synthetic New Student');
    await expect(chart(page, 'Monthly Enrollments').locator('.recharts-bar-rectangle')).toHaveCount(1);
    await expect(chart(page, 'Student Distribution').getByText('Synthetic Program', { exact: true })).toBeVisible();
    await expect(chart(page, 'Exam Performance').getByText('Synthetic Subject', { exact: true })).toBeVisible();
    await expect(card(page, 'Upcoming Exams').getByText('Synthetic New Exam', { exact: true })).toBeVisible();
    await expect(card(page, 'Recent Activities').getByText('Synthetic New Activity', { exact: true })).toBeVisible();
    const expectedTimestamp = await page.evaluate(ms => new Date(ms).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), future);
    await expect(refreshedAt(page)).toHaveText(`Last refreshed: ${expectedTimestamp}`);
    expect(await refreshedAt(page).textContent()).not.toBe(before);
  });

  test('retains previously loaded data while refresh is pending', async ({ adminPage: page }) => {
    await delayOnce(page);
    await refresh(page).click();
    await expect(refresh(page)).toBeDisabled();
    await expect(refresh(page)).toHaveAttribute('aria-busy', 'true');
    await expectMetrics(page);
    await expect(page.getByText('Loading admin dashboard', { exact: true })).toHaveCount(0);
    await release(page);
    await expect(refresh(page)).toBeEnabled();
    await expect(refresh(page)).toHaveAttribute('aria-busy', 'false');
    await expectMetrics(page);
  });

  test('shows a stale-data warning on refresh failure and clears it on retry', async ({ adminPage: page }) => {
    const before = await refreshedAt(page).textContent();
    await failOnce(page);
    await refresh(page).click();
    const warning = page.getByRole('alert').filter({ hasText: 'Refresh failed. Previously loaded data is displayed.' });
    await expect(warning).toBeVisible();
    await expectMetrics(page);
    await expect(refreshedAt(page)).toHaveText(before ?? '');
    await expect(studentTable(page).locator('tbody tr')).toHaveCount(4);
    await refresh(page).click();
    await expect(warning).toHaveCount(0);
    await expectMetrics(page);
  });

  test(
  'renders zero metrics and empty dashboard sections without crashing',
  async ({ adminPage: page }) => {
    await replaceDashboardFixture(page, {
      summary: {
        totalStudents: 0,
        totalTeachers: 0,
        totalCourses: 0,
        totalSubjects: 0,
        activeEnrollments: 0,
        attendanceRate: null,
      },

      monthlyEnrollments: Array.from(
        { length: 12 },
        (_, index) => ({
          month: `2026-${String(index + 1).padStart(2, '0')}`,
          enrollments: 0,
        })
      ),

      studentDistribution: [],

      examPerformance: [],

      attendance: {
        present: 0,
        absent: 0,
        late: 0,
      },

      recentStudents: [],

      upcomingExams: [],

      recentActivities: [],
    });

    await refresh(page).click();

    await expectMetrics(page, {
      'Total Students': '0',
      'Total Teachers': '0',
      'Total Courses': '0',
      'Total Subjects': '0',
      'Active Enrollments': '0',
      'Attendance Rate': 'N/A',
    });

    for (const name of [
      'No enrollments',
      'No student distribution',
      'No attendance records',
      'No exam results',
      'No recent students',
      'No upcoming exams',
      'No recent activities',
    ]) {
      await expect(
        heading(page, name)
      ).toBeVisible();
    }

    await expect(
      analytics(page)
    ).toBeVisible();

    await expect(
      chart(page, 'Monthly Enrollments')
        .locator('.recharts-bar-rectangle')
    ).toHaveCount(0);

    await expect(
      chart(page, 'Exam Performance')
        .locator('.recharts-bar-rectangle')
    ).toHaveCount(0);

    await expect(
      button(page, 'Add Student')
    ).toBeEnabled();
  }
);


});

test('shows initial loading skeleton then displays dashboard data', async ({ page }) => {
  await loginWithSetup(page, delayOnce);
  const loading = page.getByRole('status').filter({ hasText: 'Loading admin dashboard' });
  await expect(loading).toBeVisible();
  await expect(loading).toHaveAttribute('aria-busy', 'true');
  await expect(statistics(page)).toHaveCount(0);
  await expect(refresh(page)).toBeDisabled();
  await release(page);
  await ready(page);
  await expect(loading).toHaveCount(0);
  await expectMetrics(page);
});

test('initial load failure displays an error and recovers with Try Again', async ({ page }) => {
  await loginWithSetup(page, async p => {
    await p.evaluate(async () => {
      const path = '/src/features/dashboard/services/dashboard.service.ts';
      const { dashboardService } = await import(/* @vite-ignore */ path);
      const original = dashboardService.getAdminDashboard.bind(dashboardService);
      dashboardService.getAdminDashboard = async () => { throw new Error('Synthetic initial loading failure'); };
      Object.assign(window, { __restoreDashboardE2E: () => { dashboardService.getAdminDashboard = original; } });
    });
  });
  const error = page.getByRole('alert').filter({ hasText: 'Unable to load dashboard' });
  await expect(error).toContainText('Dashboard information is unavailable.');
  await expect(statistics(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreDashboardE2E?: () => void }).__restoreDashboardE2E?.());
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await ready(page);
  await expect(error).toHaveCount(0);
  await expectMetrics(page);
});

test('renders dashboard at mobile viewport with accessible navigation', async ({ adminPage: page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await expectMetrics(page);
  await expect(heading(page, 'Quick Actions')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeVisible();
  await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'ADMIN', 'Students');
  await expect(heading(page, 'Student Management')).toBeVisible();
});

test('redirects anonymous dashboard access to login', async ({ page }) => {
  await page.goto(ROUTES.ADMIN.DASHBOARD);
  await expectLoginPage(page);
  await expect(statistics(page)).toHaveCount(0);
});

test('blocks TEACHER access to the admin dashboard route', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.DASHBOARD);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(statistics(page)).toHaveCount(0);
});

test('blocks STUDENT access to the admin dashboard route', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.DASHBOARD);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(statistics(page)).toHaveCount(0);
});

// Supplemental direct mock-service behavior; not evidence of server authorization.
test('returns detached mock dashboard snapshots and honors an aborted request', async ({ adminPage: page }) => {
  const result = await page.evaluate(async () => {
    const path = '/src/features/dashboard/services/dashboard.service.ts';
    const { dashboardService } = await import(/* @vite-ignore */ path);
    const first = await dashboardService.getAdminDashboard();
    first.summary.totalStudents = 0;
    first.recentStudents.pop();
    const second = await dashboardService.getAdminDashboard();
    const abort = new AbortController();
    abort.abort();
    let aborted = false;
    try { await dashboardService.getAdminDashboard(abort.signal); }
    catch (error) { aborted = error instanceof DOMException && error.name === 'AbortError'; }
    return { totalStudents: second.summary.totalStudents, students: second.recentStudents.length, aborted };
  });
  expect(result).toEqual({ totalStudents: 1250, students: 4, aborted: true });
});
