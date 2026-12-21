import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment, EnrollmentStatus } from '../../../src/features/enrollments/types/enrollment.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { StudentResource, StudentResourceRow } from '../../../src/features/student-portal/types/student-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const DATE = '2026-12-01';
const CS = 'Computer Science';
const WEB = 'Web Development';
const MATH = 'Mathematics';
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'My Courses', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search records', exact: true });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter status', exact: true });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => button(page, 'Next page');
const previous = (page: Page) => button(page, 'Previous page');
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load courses' });
const metric = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
type Row = [string, string, string, EnrollmentStatus];
const makeRow = (name: string, date: string, subjects: number, state: EnrollmentStatus): Row =>
  [name, 'Enrolled: ' + date, subjects + ' subjects', state];
const BASE = [makeRow(CS, DATE, 2, 'ACTIVE'), makeRow(WEB, DATE, 2, 'ACTIVE')];

async function ready(page: Page) {
  await expectPath(page, ROUTES.STUDENT.COURSES);
  await expect(heading(page, 'My Courses')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openCourses(page: Page) {
  await navigateTo(page, 'STUDENT', 'My Courses');
  await ready(page);
}
async function rows(page: Page, expected: Row[]) {
  if (expected.length === 0) {
    await expect(table(page).getByText('No records found.', { exact: true })).toBeVisible();
    await expect(table(page).locator('tbody td')).toHaveCount(1);
  } else {
    await expect(table(page).locator('tbody tr')).toHaveCount(expected.length);
    await expect(table(page).locator('tbody td')).toHaveText(expected.flat());
  }
}
async function range(page: Page, start: number, end: number, total: number) {
  await expect(page.getByRole('navigation', { name: 'Table pagination' }))
    .toContainText('Showing ' + start + '–' + end + ' of ' + total + ' records');
}
async function signIn(page: Page, role: Role) {
  await expectLoginPage(page);
  const credentials = credentialsFor(role);
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await button(page, 'Sign In').click();
  await expectDashboard(page, role);
}
async function switchRole(page: Page, role: Role) {
  await logout(page);
  await signIn(page, role);
}
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}
async function resourceRows(page: Page): Promise<StudentResourceRow[]> {
  return page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    return studentPortalService.getResources('courses');
  });
}
interface Fixture {
  coursePatches?: (Partial<Course> & Pick<Course, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  courses?: Course[];
  subjects?: Subject[];
  enrollments?: Enrollment[];
  removeCourses?: string[];
  removeEnrollments?: string[];
  studentState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  // Only this isolated browser context's synthetic development data is changed.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const studentPath = '/src/mocks/student.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    for (const patch of input.coursePatches ?? []) {
      const item = academicRepository.courses.find((c: Course) => c.id === patch.id);
      if (!item) throw new Error('Missing course: ' + patch.id);
      Object.assign(item, patch);
    }
    for (const patch of input.enrollmentPatches ?? []) {
      const item = enrollmentRepository.enrollments.find((e: Enrollment) => e.id === patch.id);
      if (!item) throw new Error('Missing enrollment: ' + patch.id);
      Object.assign(item, patch);
    }
    academicRepository.courses.push(...(input.courses ?? []));
    academicRepository.subjects.push(...(input.subjects ?? []));
    enrollmentRepository.enrollments.push(...(input.enrollments ?? []));
    academicRepository.courses = academicRepository.courses.filter((c: Course) => !input.removeCourses?.includes(c.id));
    enrollmentRepository.enrollments = enrollmentRepository.enrollments.filter((e: Enrollment) => !input.removeEnrollments?.includes(e.id));
    if (input.studentState === 'INACTIVE') {
      const student = studentRepository.students.find((s: Student) => s.id === 'ST001');
      if (!student) throw new Error('Missing student');
      student.status = 'INACTIVE';
    } else if (input.studentState === 'MISSING') {
      studentRepository.students = studentRepository.students.filter((s: Student) => s.id !== 'ST001');
    }
  }, fixture);
}
async function openSeeded(page: Page, fixture: Fixture) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'STUDENT');
  await openCourses(page);
}
function course(id: string, overrides: Partial<Course> = {}): Course {
  return { id, code: id, name: id, teacherId: 'TCH001', status: 'ACTIVE',
    description: 'Synthetic private course description', createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
function subject(id: string, courseId: string, overrides: Partial<Subject> = {}): Subject {
  return { id, code: id, name: id, courseId, credits: 3, status: 'ACTIVE',
    description: 'Synthetic subject description', createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
function enrollment(id: string, courseId: string, overrides: Partial<Enrollment> = {}): Enrollment {
  return { id, studentId: 'ST001', courseId, enrollmentDate: DATE, status: 'ACTIVE',
    notes: 'Synthetic private enrollment note', createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const HISTORICAL_COURSE = course('HIST', { name: 'Historical Mathematics' });
const MIXED: Fixture = {
  enrollmentPatches: [{ id: 'EN002', status: 'COMPLETED', enrollmentDate: '2026-11-30' }],
  courses: [HISTORICAL_COURSE],
  enrollments: [enrollment('E2E-OLD', HISTORICAL_COURSE.id, { status: 'CANCELLED', enrollmentDate: '2026-11-29' }),
    enrollment('E2E-OTHER', 'CR003', { studentId: 'ST002', status: 'CANCELLED' })],
};
const MIXED_ROWS = [BASE[0], makeRow(WEB, '2026-11-30', 2, 'COMPLETED'), makeRow('Historical Mathematics', '2026-11-29', 0, 'CANCELLED')];
const MANY_COURSES = Array.from({ length: 32 }, (_, i) => course('E2E-CR-' + i, {
  name: (i < 22 ? 'Foundation ' : 'Advanced ') + String(i + 1).padStart(2, '0'),
}));
const MANY_ENROLLMENTS = MANY_COURSES.map((c, i) => enrollment('E2E-EN-' + i, c.id, {
  status: i % 4 < 2 ? 'ACTIVE' : i % 4 === 2 ? 'COMPLETED' : 'CANCELLED',
}));
const MANY_ROWS = [...BASE, ...MANY_COURSES.map((c, i) => makeRow(c.name, DATE, 0, MANY_ENROLLMENTS[i].status))];
const MANY_FIXTURE = {
  courses: [...MANY_COURSES, course('FOREIGN', { name: 'Foundation Foreign' })],
  enrollments: [...MANY_ENROLLMENTS, enrollment('FOREIGN-EN', 'FOREIGN', { studentId: 'ST002' })],
};

test('opens My Courses with title, four columns, accessible filters and default pagination', async ({ studentPage: page }) => {
  await openCourses(page);
  await expect(page.getByText('View your course enrollments.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Course', 'Description', 'Details', 'Status']);
  await expect(search(page)).toHaveAttribute('placeholder', 'Search courses...');
  await expect(search(page)).toHaveValue('');
  await expect(status(page)).toHaveValue('ALL');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE']);
  await expect(size(page)).toHaveValue('10');
});
test('displays exactly Rahul’s two enrollments with course names, dates, subject counts and status', async ({ studentPage: page }) => {
  await openCourses(page);
  await rows(page, BASE);
  await range(page, 1, 2, 2);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  expect((await resourceRows(page)).map(r => r.id)).toEqual(['EN001', 'EN002']);
});
test('excludes unowned enrollments including a classmate’s enrollment in the same course', async ({ page }) => {
  await openSeeded(page, { enrollments: [enrollment('E2E-PRIYA-MATH', 'CR003', { studentId: 'ST002', status: 'CANCELLED' })] });
  await rows(page, BASE);
  await search(page).fill(MATH);
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE']);
});
test('renders newly enrolled courses but excludes catalog-only and other-student courses', async ({ page }) => {
  await openSeeded(page, {
    courses: [course('CATALOG-ONLY'), course('OTHER-COURSE')],
    enrollments: [enrollment('OWN-MATH', 'CR003'), enrollment('OTHER-COURSE-EN', 'OTHER-COURSE', { studentId: 'ST002' })],
  });
  await rows(page, [...BASE, makeRow(MATH, DATE, 0, 'ACTIVE')]);
  await range(page, 1, 3, 3);
});
test('preserves ACTIVE, COMPLETED and CANCELLED enrollment dates and statuses', async ({ page }) => {
  await openSeeded(page, MIXED);
  await rows(page, MIXED_ROWS);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE', 'COMPLETED', 'CANCELLED']);
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await expect(metric(page, 'Enrolled Courses')).toHaveText('1');
  await openCourses(page);
  await rows(page, MIXED_ROWS);
});
test('counts all related subjects including inactive records and excludes unrelated or orphan subjects', async ({ page }) => {
  await openSeeded(page, { subjects: [
    subject('CS-NEW', 'CR001'), subject('CS-INACTIVE', 'CR001', { status: 'INACTIVE' }),
    subject('MATH-SUB', 'CR003'), subject('ORPHAN', 'missing'),
  ] });
  await rows(page, [makeRow(CS, DATE, 4, 'ACTIVE'), BASE[1]]);
});
test('derives enrollment status independently of course inactivity and teacher assignment', async ({ page }) => {
  await openSeeded(page, { coursePatches: [{ id: 'CR001', status: 'INACTIVE', teacherId: 'TCH002' }, { id: 'CR002', teacherId: 'missing' }] });
  await rows(page, BASE);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE']);
});
test('uses a renamed course’s current name without changing enrollment date or status', async ({ page }) => {
  await openSeeded(page, { coursePatches: [{ id: 'CR001', name: 'Renamed Computing' }] });
  await rows(page, [makeRow('Renamed Computing', DATE, 2, 'ACTIVE'), BASE[1]]);
  await search(page).fill(CS);
  await rows(page, []);
});
test('shows unavailable-course fallback and its stored enrollment if the course record is missing', async ({ page }) => {
  await openSeeded(page, { removeCourses: ['CR001'] });
  await rows(page, [makeRow('Unavailable course', DATE, 2, 'ACTIVE'), BASE[1]]);
  await search(page).fill('Unavailable course');
  await rows(page, [makeRow('Unavailable course', DATE, 2, 'ACTIVE')]);
});
test('keeps distinct enrollment records even when course names match', async ({ page }) => {
  await openSeeded(page, { enrollments: [enrollment('DUPLICATE-OWN', 'CR001', { enrollmentDate: '2026-11-28', status: 'COMPLETED' })] });
  await rows(page, [...BASE, makeRow(CS, '2026-11-28', 2, 'COMPLETED')]);
  expect((await resourceRows(page)).map(r => r.id)).toEqual(['EN001', 'EN002', 'DUPLICATE-OWN']);
});
test('renders no-record state and only All Statuses when there are no owned enrollments', async ({ page }) => {
  await openSeeded(page, { removeEnrollments: ['EN001', 'EN002'], enrollments: [enrollment('OTHER-CANCELLED', 'CR003', { studentId: 'ST002', status: 'CANCELLED' })] });
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
});

for (const [name, term, indices] of [
  ['partial course name', 'computer', [0]],
  ['case and surrounding whitespace', '  WEB DEVelopment  ', [1]],
  ['enrollment date', '2026-11-30', [1]],
  ['enrollment description', 'Enrolled: 2026-12-01', [0]],
  ['subject count', '0 subjects', [2]],
  ['combined visible fields', 'science enrolled:', [0]],
  ['whitespace-only search', '   ', [0, 1, 2]],
] as const) {
  test('search supports ' + name, async ({ page }) => {
    await openSeeded(page, MIXED);
    await search(page).fill(term);
    await rows(page, indices.map(i => MIXED_ROWS[i]));
    await range(page, 1, indices.length, indices.length);
  });
}
test('no-match search shows zero records and recovers when cleared', async ({ studentPage: page }) => {
  await openCourses(page);
  await search(page).fill('nonexistent course');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  await search(page).clear();
  await rows(page, BASE);
  await range(page, 1, 2, 2);
});
test('does not expose or search by enrollment notes, course code, student identity or hidden status text', async ({ page }) => {
  await openSeeded(page, MIXED);
  for (const term of ['Regular enrollment.', 'Synthetic private enrollment note', 'CS101', 'ROLL001', 'EN001', PRIYA, 'COMPLETED']) {
    await expect(table(page).getByText(term, { exact: true })).toHaveCount(term === 'COMPLETED' ? 1 : 0);
    await search(page).fill(term);
    await rows(page, []);
    await range(page, 0, 0, 0);
    await search(page).clear();
    await rows(page, MIXED_ROWS);
  }
});
for (const [state, index] of [['ACTIVE', 0], ['COMPLETED', 1], ['CANCELLED', 2]] as const) {
  test('filters ' + state + ' and restores all enrollment records', async ({ page }) => {
    await openSeeded(page, MIXED);
    await status(page).selectOption(state);
    await rows(page, [MIXED_ROWS[index]]);
    await range(page, 1, 1, 1);
    await status(page).selectOption('ALL');
    await rows(page, MIXED_ROWS);
  });
}
test('combines search and status with AND semantics and recovers from no match', async ({ page }) => {
  await openSeeded(page, MIXED);
  await search(page).fill('web');
  await status(page).selectOption('ACTIVE');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await status(page).selectOption('COMPLETED');
  await rows(page, [MIXED_ROWS[1]]);
  await search(page).clear();
  await rows(page, [MIXED_ROWS[1]]);
  await status(page).selectOption('ALL');
  await rows(page, MIXED_ROWS);
});

test('visits all 34 owned rows in order without duplicates or foreign data and navigates backward', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  for (let start = 0; start < MANY_ROWS.length; start += 10) {
    await rows(page, MANY_ROWS.slice(start, start + 10));
    await range(page, start + 1, Math.min(start + 10, 34), 34);
    if (start + 10 < MANY_ROWS.length) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeEnabled();
  await previous(page).click();
  await rows(page, MANY_ROWS.slice(20, 30));
  await range(page, 21, 30, 34);
});
test('supports all four page sizes and resets to page one after page-size changes', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await expect(size(page).getByRole('option')).toHaveText(['10 rows', '25 rows', '50 rows', '100 rows']);
  await next(page).click();
  await next(page).click();
  await size(page).selectOption('25');
  await rows(page, MANY_ROWS.slice(0, 25));
  await range(page, 1, 25, 34);
  await next(page).click();
  await rows(page, MANY_ROWS.slice(25));
  await range(page, 26, 34, 34);
  for (const limit of ['50', '100', '10']) {
    await size(page).selectOption(limit);
    await rows(page, MANY_ROWS.slice(0, Number(limit)));
    await range(page, 1, Math.min(Number(limit), 34), 34);
  }
});
test('resets to page one when search matches multiple result pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await search(page).fill('Foundation');
  const filtered = MANY_ROWS.filter(r => r[0].startsWith('Foundation'));
  expect(filtered).toHaveLength(22);
  await rows(page, filtered.slice(0, 10));
  await range(page, 1, 10, 22);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, filtered.slice(10, 20));
  await search(page).clear();
  await rows(page, MANY_ROWS.slice(0, 10));
});
test('resets to page one on status change while ACTIVE still spans multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  const active = MANY_ROWS.filter(r => r[3] === 'ACTIVE');
  expect(active).toHaveLength(18);
  await status(page).selectOption('ACTIVE');
  await rows(page, active.slice(0, 10));
  await range(page, 1, 10, 18);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, active.slice(10));
  await range(page, 11, 18, 18);
  await status(page).selectOption('COMPLETED');
  await rows(page, MANY_ROWS.filter(r => r[3] === 'COMPLETED'));
  await range(page, 1, 8, 8);
});
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    return structuredClone({ academic: academicRepository, enrollments: enrollmentRepository.enrollments });
  });
}
test('is read-only, has no enrollment mutation controls and filtering does not alter either repository', async ({ page }) => {
  await openSeeded(page, MIXED);
  const before = await snapshot(page);
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /enroll student|add course|edit enrollment|delete enrollment|complete enrollment|cancel enrollment/i })).toHaveCount(0);
  await search(page).fill('history');
  await status(page).selectOption('CANCELLED');
  await rows(page, []);
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await openCourses(page);
  await rows(page, MIXED_ROWS);
  expect(await snapshot(page)).toEqual(before);
});
test('returns detached student enrollment summaries rather than mutable repository records', async ({ studentPage: page }) => {
  await openCourses(page);
  const before = await snapshot(page);
  const result = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const data: StudentResourceRow[] = await studentPortalService.getResources('courses');
    data[0].name = 'Mutated copy';
    data[0].status = 'CANCELLED';
    data.pop();
    return studentPortalService.getResources('courses');
  });
  expect(result).toEqual(BASE.map((r, i) => ({
    id: i === 0 ? 'EN001' : 'EN002', name: r[0], description: r[1], details: r[2], status: r[3],
  })));
  expect(await snapshot(page)).toEqual(before);
  await rows(page, BASE);
});
test('rejects direct student calls to all admin-only mock enrollment mutation operations', async ({ studentPage: page }) => {
  await openCourses(page);
  const before = await snapshot(page);
  const errors = await page.evaluate(async () => {
    const path = '/src/features/enrollments/services/enrollment.service.ts';
    const { enrollmentService } = await import(/* @vite-ignore */ path);
    const errors = [];
    for (const operation of [
      () => enrollmentService.createEnrollment({ studentId: 'ST001', courseId: 'CR003', enrollmentDate: '2026-12-01', notes: '' }),
      () => enrollmentService.updateEnrollment('EN001', { enrollmentDate: '2026-11-30', notes: '' }),
      () => enrollmentService.updateStatus('EN001', 'COMPLETED'),
      () => enrollmentService.deleteEnrollment('EN001'),
    ]) {
      try { await operation(); errors.push(null); }
      catch (e) { const error = e as { code: string; statusCode: number }; errors.push({ code: error.code, statusCode: error.statusCode }); }
    }
    return errors;
  });
  expect(errors).toEqual(Array(4).fill({ code: 'FORBIDDEN', statusCode: 403 }));
  expect(await snapshot(page)).toEqual(before);
  await rows(page, BASE);
});

async function openAdminEnrollments(page: Page) {
  await navigateTo(page, 'ADMIN', 'Enrollments');
  await expect(heading(page, 'Enrollment Management')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Enrollment records' })).toBeVisible();
}
const adminRow = (page: Page, student: string, course: string) =>
  page.getByRole('table', { name: 'Enrollment records' }).getByRole('row')
    .filter({ has: page.getByText(student, { exact: true }) }).filter({ has: page.getByText(course, { exact: true }) });
async function createAdminEnrollment(page: Page, studentId: string) {
  await openAdminEnrollments(page);
  await button(page, 'Enroll Student').click();
  await expect(heading(page, 'Create Enrollment')).toBeVisible();
  await page.getByLabel('Select Student', { exact: true }).selectOption(studentId);
  await page.getByLabel('Select Course', { exact: true }).selectOption('CR003');
  await page.getByLabel('Enrollment Date', { exact: true }).fill(DATE);
  await page.getByLabel('Notes', { exact: true }).fill('Synthetic admin private note');
  await button(page, 'Create Enrollment').click();
  await expect(heading(page, 'Enrollment Details')).toBeVisible();
}
async function studentAfterAdmin(page: Page) {
  await switchRole(page, 'STUDENT');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await openCourses(page);
}
test('reflects actual admin-created student enrollment and updated dashboard count', async ({ studentPage: page }) => {
  await openCourses(page);
  await rows(page, BASE);
  await switchRole(page, 'ADMIN');
  await createAdminEnrollment(page, 'ST001');
  await switchRole(page, 'STUDENT');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await expect(metric(page, 'Enrolled Courses')).toHaveText('3');
  await openCourses(page);
  await rows(page, [...BASE, makeRow(MATH, DATE, 0, 'ACTIVE')]);
  await range(page, 1, 3, 3);
});
test('does not show an actual admin enrollment for a different student', async ({ adminPage: page }) => {
  await createAdminEnrollment(page, 'ST002');
  await studentAfterAdmin(page);
  await rows(page, BASE);
  await range(page, 1, 2, 2);
});
test('reflects actual admin enrollment date update without exposing notes', async ({ adminPage: page }) => {
  await openAdminEnrollments(page);
  await adminRow(page, RAHUL, CS).getByRole('button', { name: 'Edit enrollment', exact: true }).click();
  await expect(heading(page, 'Edit Enrollment')).toBeVisible();
  await page.getByLabel('Enrollment Date', { exact: true }).fill('2026-11-30');
  await page.getByLabel('Notes', { exact: true }).fill('Updated private note');
  await button(page, 'Update Enrollment').click();
  await expect(heading(page, 'Enrollment Details')).toBeVisible();
  await studentAfterAdmin(page);
  await rows(page, [makeRow(CS, '2026-11-30', 2, 'ACTIVE'), BASE[1]]);
  await search(page).fill('Updated private note');
  await rows(page, []);
});
for (const [action, title, state] of [
  ['Complete', 'Complete Enrollment', 'COMPLETED'],
  ['Cancel', 'Cancel Enrollment', 'CANCELLED'],
] as const) {
  test('reflects actual admin transition to ' + state + ' while retaining the enrollment', async ({ adminPage: page }) => {
    await openAdminEnrollments(page);
    await adminRow(page, RAHUL, CS).getByRole('button', { name: action, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(adminRow(page, RAHUL, CS).getByRole('cell', { name: state, exact: true })).toBeVisible();
    await switchRole(page, 'STUDENT');
    await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
    await expect(metric(page, 'Enrolled Courses')).toHaveText('1');
    await openCourses(page);
    await rows(page, [makeRow(CS, DATE, 2, state), BASE[1]]);
    await status(page).selectOption(state);
    await rows(page, [makeRow(CS, DATE, 2, state)]);
  });
}
test('removes actual admin-deleted enrollment from list and dashboard', async ({ studentPage: page }) => {
  await openCourses(page);
  await rows(page, BASE);
  await switchRole(page, 'ADMIN');
  await openAdminEnrollments(page);
  await adminRow(page, RAHUL, CS).getByRole('button', { name: 'Delete enrollment', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Enrollment', exact: true });
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(adminRow(page, RAHUL, CS)).toHaveCount(0);
  await switchRole(page, 'STUDENT');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await expect(metric(page, 'Enrolled Courses')).toHaveText('1');
  await openCourses(page);
  await rows(page, [BASE[1]]);
  await range(page, 1, 1, 1);
});

test('shows loader while initial course query is pending and renders rows after release', async ({ studentPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getResources.bind(studentPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    studentPortalService.getResources = async (resource: StudentResource) => {
      if (resource === 'courses') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseStudentCoursesE2E: () => {
      studentPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'STUDENT', 'My Courses');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentCoursesE2E?: () => void }).__releaseStudentCoursesE2E?.());
  await ready(page);
  await rows(page, BASE);
});
test('shows initial service failure and recovers through Try Again', async ({ studentPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getResources.bind(studentPortalService);
    studentPortalService.getResources = async (resource: StudentResource) => {
      if (resource === 'courses') throw new Error('Synthetic student courses failure');
      return original(resource);
    };
    Object.assign(window, { __restoreStudentCoursesE2E: () => { studentPortalService.getResources = original; } });
  });
  await navigateTo(page, 'STUDENT', 'My Courses');
  await expect(errorState(page)).toContainText('Synthetic student courses failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreStudentCoursesE2E?: () => void }).__restoreStudentCoursesE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again', exact: true }).click();
  await ready(page);
  await rows(page, BASE);
});
test('supports mobile navigation, search and filtering in a 390px viewport without document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, MIXED);
  await rows(page, MIXED_ROWS);
  await search(page).fill('web');
  await status(page).selectOption('COMPLETED');
  await rows(page, [MIXED_ROWS[1]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    try { await studentPortalService.getResources('courses'); return null; }
    catch (e) { const error = e as { code: string; statusCode: number }; return { code: error.code, statusCode: error.statusCode }; }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}
for (const state of ['INACTIVE', 'MISSING'] as const) {
  test('denies course data for a linked student profile that is ' + state.toLowerCase(), async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { studentState: state });
    await signIn(page, 'STUDENT');
    await navigateTo(page, 'STUDENT', 'My Courses');
    await expect(errorState(page)).toContainText('No active student profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}
test('redirects anonymous route access and rejects direct mock-service calls', async ({ page }) => {
  await page.goto(ROUTES.STUDENT.COURSES);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});
test('denies ADMIN access to student course route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.COURSES);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
test('denies TEACHER access to student course route and mock service', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.COURSES);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
