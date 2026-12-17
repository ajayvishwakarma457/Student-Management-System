import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { TeacherResource } from '../../../src/features/teacher-portal/types/teacher-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'My Students', exact: true });
const row = (page: Page, name: string, course: string) => table(page).getByRole('row')
  .filter({ has: page.getByRole('cell', { name, exact: true }) })
  .filter({ has: page.getByRole('cell', { name: course, exact: true }) });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search resources' });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter by status' });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => page.getByRole('button', { name: 'Next page', exact: true });
const previous = (page: Page) => page.getByRole('button', { name: 'Previous page', exact: true });
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load students' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function ready(page: Page) {
  await expectPath(page, ROUTES.TEACHER.STUDENTS);
  await expect(heading(page, 'My Students')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openStudents(page: Page) {
  await navigateTo(page, 'TEACHER', 'My Students');
  await ready(page);
}
async function range(page: Page, start: number, end: number, total: number) {
  await expect(page.getByRole('navigation', { name: 'Table pagination' }))
    .toContainText(`Showing ${start}–${end} of ${total} records`);
}
type StudentRow = [string, string, string, string];
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const CS = 'Computer Science';
const WEB = 'Web Development';
const DATE = '2026-12-01';
const makeRow = (name: string, course: string, date = DATE): StudentRow => [name, course, 'Enrolled: ' + date, 'ACTIVE'];
const SEED_ROWS = [makeRow(RAHUL, CS), makeRow(RAHUL, WEB), makeRow(PRIYA, CS)];
async function rows(page: Page, expected: StudentRow[]) {
  if (expected.length === 0) {
    await expect(table(page).getByText('No assigned records found.', { exact: true })).toBeVisible();
    await expect(table(page).locator('tbody td')).toHaveCount(1);
  } else {
    await expect(table(page).locator('tbody tr')).toHaveCount(expected.length);
    await expect(table(page).locator('tbody td')).toHaveText(expected.flat());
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
  studentPatches?: (Partial<Student> & Pick<Student, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  students?: Student[];
  enrollments?: Enrollment[];
  teacherState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  // Mutate only the isolated browser's development repositories.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const studentPath = '/src/mocks/student.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const teacherPath = '/src/mocks/teacher.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { teacherRepository } = await import(/* @vite-ignore */ teacherPath);
    for (const patch of input.coursePatches ?? []) {
      const item = academicRepository.courses.find((c: Course) => c.id === patch.id);
      if (!item) throw new Error('Missing course fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    for (const patch of input.studentPatches ?? []) {
      const item = studentRepository.students.find((s: Student) => s.id === patch.id);
      if (!item) throw new Error('Missing student fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    for (const patch of input.enrollmentPatches ?? []) {
      const item = enrollmentRepository.enrollments.find((e: Enrollment) => e.id === patch.id);
      if (!item) throw new Error('Missing enrollment fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    studentRepository.students.push(...(input.students ?? []));
    enrollmentRepository.enrollments.push(...(input.enrollments ?? []));
    if (input.teacherState) {
      const teacher = teacherRepository.teachers.find((item: { id: string }) => item.id === 'TCH001');
      if (!teacher) throw new Error('Missing teacher fixture');
      if (input.teacherState === 'INACTIVE') teacher.status = 'INACTIVE';
      else teacherRepository.teachers = teacherRepository.teachers.filter((item: { id: string }) => item.id !== 'TCH001');
    }
  }, fixture);
}
async function openSeeded(page: Page, fixture: Fixture) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'TEACHER');
  await openStudents(page);
}
function student(id: string, firstName: string, lastName: string): Student {
  return {
    id, firstName, lastName, email: id.toLowerCase() + '@example.test',
    rollNumber: 'ROLL-' + id, status: 'ACTIVE', createdAt: STAMP, updatedAt: STAMP,
  };
}
function enrollment(id: string, overrides: Partial<Enrollment> = {}): Enrollment {
  return {
    id, studentId: 'ST002', courseId: 'CR002', status: 'ACTIVE',
    enrollmentDate: DATE, notes: 'Synthetic private note',
    createdAt: STAMP, updatedAt: STAMP, ...overrides,
  };
}
const FOREIGN = student('E2E-FOREIGN', 'Foreign', 'Learner');
const MANY_STUDENTS = Array.from({ length: 29 }, (_, i) => student(
  `E2E-ST-${String(i + 1).padStart(2, '0')}`, i < 21 ? 'Foundation' : 'Advanced',
  `Learner ${String(i + 1).padStart(2, '0')}`,
));
const MANY_ENROLLMENTS = MANY_STUDENTS.map((s, i) => enrollment(`E2E-EN-${i + 1}`, {
  studentId: s.id, courseId: i % 2 === 0 ? 'CR001' : 'CR002',
}));
const MANY_ROWS = MANY_STUDENTS.map((s, i) => makeRow(
  s.firstName + ' ' + s.lastName, i % 2 === 0 ? CS : WEB,
));
const ALL_ROWS = [...SEED_ROWS, ...MANY_ROWS];
const MANY_FIXTURE = {
  students: [...MANY_STUDENTS, FOREIGN],
  enrollments: [...MANY_ENROLLMENTS,
    enrollment('E2E-FOREIGN-EN', { studentId: FOREIGN.id, courseId: 'CR003' }),
    enrollment('E2E-TERMINAL-EN', { studentId: FOREIGN.id, status: 'COMPLETED' })],
};

test('renders the My Students page and correct read-only table schema', async ({ teacherPage: page }) => {
  await openStudents(page);
  await expect(page.getByText('View students enrolled in your courses.', { exact: true })).toBeVisible();
  await expect(page.getByText('Development preview — assigned resources only.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Student Name', 'Course', 'Details', 'Status']);
  await expect(status(page)).toHaveValue('ALL');
  await expect(size(page)).toHaveValue('10');
});

test('displays three active enrollment rows for the two seeded students', async ({ teacherPage: page }) => {
  await openStudents(page);
  await rows(page, SEED_ROWS);
  await range(page, 1, 3, 3);
  await expect(table(page).getByRole('cell', { name: RAHUL, exact: true })).toHaveCount(2);
  await expect(table(page).getByRole('cell', { name: PRIYA, exact: true })).toHaveCount(1);
});

test('distinguishes enrollment rows from unique student totals on the dashboard', async ({ teacherPage: page }) => {
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
  const metric = page.getByText('Total Students', { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
  await expect(metric).toHaveText('2');
  await openStudents(page);
  await rows(page, SEED_ROWS);
  await range(page, 1, 3, 3);
});

test('returns exclusively active enrollments for owned courses, even for shared students', async ({ page }) => {
  await openSeeded(page, { students: [FOREIGN], enrollments: [
    enrollment('OWNED-PRIYA', { enrollmentDate: '2026-12-02' }),
    enrollment('FOREIGN-RAHUL', { studentId: 'ST001', courseId: 'CR003' }),
    enrollment('FOREIGN-ONLY', { studentId: FOREIGN.id, courseId: 'CR003' }),
    enrollment('MISSING-COURSE', { studentId: FOREIGN.id, courseId: 'missing' }),
  ] });
  await rows(page, [...SEED_ROWS, makeRow(PRIYA, WEB, '2026-12-02')]);
  await range(page, 1, 4, 4);
  for (const term of ['Foreign Learner', 'Mathematics']) {
    await search(page).fill(term);
    await rows(page, []);
  }
});

test('excludes students without an enrollment even when their profile is active', async ({ page }) => {
  const unassigned = student('UNASSIGNED', 'Unassigned', 'Learner');
  await openSeeded(page, { students: [unassigned] });
  await search(page).fill('Unassigned');
  await rows(page, []);
  await range(page, 0, 0, 0);
});

test('excludes completed enrollments while retaining other active enrollments for the same student', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [{ id: 'EN001', status: 'COMPLETED' }] });
  await rows(page, [SEED_ROWS[1], SEED_ROWS[2]]);
  await range(page, 1, 2, 2);
});

test('excludes cancelled enrollments and their student when no active enrollment remains', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [{ id: 'EN003', status: 'CANCELLED' }] });
  await rows(page, SEED_ROWS.slice(0, 2));
  await search(page).fill('Priya');
  await rows(page, []);
});

test('does not offer completed or cancelled statuses in an active-enrollment-only list', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [{ id: 'EN001', status: 'COMPLETED' }, { id: 'EN003', status: 'CANCELLED' }] });
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE']);
  await status(page).selectOption('ACTIVE');
  await rows(page, [SEED_ROWS[1]]);
  await status(page).selectOption('ALL');
  await rows(page, [SEED_ROWS[1]]);
});

test('uses enrollment status rather than student or course status for current membership', async ({ page }) => {
  // Existing development behavior: an ACTIVE enrollment remains visible even
  // when its student profile or the associated owned course is INACTIVE.
  await openSeeded(page, { studentPatches: [{ id: 'ST002', status: 'INACTIVE' }],
    coursePatches: [{ id: 'CR001', status: 'INACTIVE' }] });
  await rows(page, SEED_ROWS);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE']);
});

test('resolves current student and course names rather than enrollment notes or stale labels', async ({ page }) => {
  await openSeeded(page, { studentPatches: [{ id: 'ST001', firstName: 'Updated', lastName: 'Learner' }],
    coursePatches: [{ id: 'CR001', name: 'Updated Computing' }] });
  await rows(page, [makeRow('Updated Learner', 'Updated Computing'),
    makeRow('Updated Learner', WEB), makeRow(PRIYA, 'Updated Computing')]);
});

test('handles an enrollment with a missing student profile using the existing unavailable label', async ({ page }) => {
  // A deliberately inconsistent synthetic fixture tests current graceful
  // rendering, not a claim that dangling references are valid data.
  await openSeeded(page, { enrollments: [enrollment('E2E-ORPHAN', { studentId: 'missing-student' })] });
  await rows(page, [...SEED_ROWS, makeRow('Unavailable student', WEB)]);
  await search(page).fill('Unavailable student');
  await rows(page, [makeRow('Unavailable student', WEB)]);
});

test('shows enrollment date details and searches dates without exposing private enrollment notes', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [{ id: 'EN001', enrollmentDate: '2026-11-29', notes: 'Hidden enrollment note' }] });
  await search(page).fill('2026-11-29');
  await rows(page, [makeRow(RAHUL, CS, '2026-11-29')]);
  await search(page).fill('Hidden enrollment note');
  await rows(page, []);
});

for (const [label, term, expected] of [
  ['partial first name', 'rahul', SEED_ROWS.slice(0, 2)],
  ['last name', 'PATEL', [SEED_ROWS[2]]],
  ['trimmed mixed-case full name', '  rAhUl SHARma ', SEED_ROWS.slice(0, 2)],
  ['course name', 'Computer Science', [SEED_ROWS[0], SEED_ROWS[2]]],
  ['enrollment-date details', 'Enrolled: 2026-12-01', SEED_ROWS],
  ['whitespace-only search', '   ', SEED_ROWS],
] as const) {
  test(`search supports ${label}`, async ({ teacherPage: page }) => {
    await openStudents(page);
    await search(page).fill(term);
    await rows(page, [...expected]);
    await range(page, 1, expected.length, expected.length);
  });
}

test('shows only intended summary fields; private email, roll number, profile and notes are not searchable', async ({ teacherPage: page }) => {
  await openStudents(page);
  for (const term of ['rahul@example.com', 'ROLL001', 'Demo Guardian', 'Demo Student Address', 'Regular enrollment.']) {
    await expect(table(page).getByText(term, { exact: false })).toHaveCount(0);
    await search(page).fill(term);
    await rows(page, []);
  }
  await search(page).clear();
  await rows(page, SEED_ROWS);
});

test('combined search/status filtering and no-result recovery use matching rows only', async ({ teacherPage: page }) => {
  await openStudents(page);
  await status(page).selectOption('ACTIVE');
  await search(page).fill('Web Development');
  await rows(page, [SEED_ROWS[1]]);
  await search(page).fill('NOT-FOUND');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  await search(page).clear();
  await rows(page, SEED_ROWS);
  await status(page).selectOption('ALL');
  await range(page, 1, 3, 3);
});

test('shows empty state when all enrollments are terminal, even with assigned courses', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [
    { id: 'EN001', status: 'COMPLETED' }, { id: 'EN002', status: 'CANCELLED' }, { id: 'EN003', status: 'COMPLETED' },
  ] });
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
});

test('excludes prior students when the teacher no longer owns any enrolled courses', async ({ page }) => {
  await openSeeded(page, { coursePatches: [{ id: 'CR001', teacherId: 'TCH002' }, { id: 'CR002', teacherId: 'TCH002' }] });
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
});

test('disables both pagination buttons for the baseline single page', async ({ teacherPage: page }) => {
  await openStudents(page);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('traverses all 32 permitted enrollment rows exactly once and back without foreign or terminal rows', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  for (let index = 0; index < 4; index++) {
    const start = index * 10;
    await rows(page, ALL_ROWS.slice(start, start + 10));
    await range(page, start + 1, Math.min(start + 10, 32), 32);
    if (index < 3) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await previous(page).click();
  await rows(page, ALL_ROWS.slice(20, 30));
  await range(page, 21, 30, 32);
});

test('supports all page sizes and resets to page one when size changes', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await expect(size(page).getByRole('option')).toHaveText(['10 rows', '25 rows', '50 rows', '100 rows']);
  await next(page).click();
  await next(page).click();
  await size(page).selectOption('25');
  await rows(page, ALL_ROWS.slice(0, 25));
  await range(page, 1, 25, 32);
  await next(page).click();
  await rows(page, ALL_ROWS.slice(25));
  await range(page, 26, 32, 32);
  for (const limit of ['50', '100']) {
    await size(page).selectOption(limit);
    await rows(page, ALL_ROWS);
    await range(page, 1, 32, 32);
    await expect(next(page)).toBeDisabled();
  }
  await size(page).selectOption('10');
  await rows(page, ALL_ROWS.slice(0, 10));
});

test('resets page on search and restores unfiltered results after clearing', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await search(page).fill('Foundation');
  await rows(page, MANY_ROWS.slice(0, 10));
  await range(page, 1, 10, 21);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, MANY_ROWS.slice(10, 20));
  await search(page).clear();
  await rows(page, ALL_ROWS.slice(0, 10));
});

test('selecting ACTIVE resets pagination even when all rows already match', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await status(page).selectOption('ACTIVE');
  await rows(page, ALL_ROWS.slice(0, 10));
  await range(page, 1, 10, 32);
  await next(page).click();
  await status(page).selectOption('ALL');
  await range(page, 1, 10, 32);
});

test('is read-only and does not mutate student, enrollment or academic repositories during filtering', async ({ teacherPage: page }) => {
  const snapshot = () => page.evaluate(async () => {
    const studentPath = '/src/mocks/student.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const academicPath = '/src/mocks/academic.repository.ts';
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    return structuredClone({ studentRepository, enrollmentRepository, academicRepository });
  });
  const before = await snapshot();
  await openStudents(page);
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /add student|create student|edit student|delete student|enroll student|update enrollment/i })).toHaveCount(0);
  await search(page).fill('Priya');
  await rows(page, [SEED_ROWS[2]]);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await openStudents(page);
  await rows(page, SEED_ROWS);
  expect(await snapshot()).toEqual(before);
});

test('mock response contains only enrollment summary fields and returns detached copies', async ({ teacherPage: page }) => {
  const result = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const first = await teacherPortalService.getResources('students');
    first[0].name = 'E2E mutated copy';
    first.pop();
    return teacherPortalService.getResources('students');
  });
  expect(result).toEqual(SEED_ROWS.map(([name, course, description, status], index) => ({
    id: `EN00${index + 1}`, name, course, description, status,
  })));
  await openStudents(page);
  await rows(page, SEED_ROWS);
});

async function openAdminEnrollments(page: Page) {
  await navigateTo(page, 'ADMIN', 'Enrollments');
  await expect(heading(page, 'Enrollment Management')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Enrollment records', exact: true })).toBeVisible();
}
const adminRow = (page: Page, name: string, course: string) => page
  .getByRole('table', { name: 'Enrollment records', exact: true }).getByRole('row')
  .filter({ has: page.getByText(name, { exact: true }) })
  .filter({ has: page.getByText(course, { exact: true }) });

test('shows an actual new admin-created active enrollment after teacher sign-in', async ({ adminPage: page }) => {
  await openAdminEnrollments(page);
  await button(page, 'Enroll Student').click();
  await expect(heading(page, 'Create Enrollment')).toBeVisible();
  await page.getByLabel('Select Student', { exact: true }).selectOption('ST002');
  await page.getByLabel('Select Course', { exact: true }).selectOption('CR002');
  await page.getByLabel('Enrollment Date', { exact: true }).fill(DATE);
  await page.getByLabel('Notes', { exact: true }).fill('Synthetic cross-portal enrollment');
  await button(page, 'Create Enrollment').click();
  await expect(heading(page, 'Enrollment Details')).toBeVisible();
  await logout(page);
  // Keep the same SPA; a full reload would reset all in-memory repositories.
  await signIn(page, 'TEACHER');
  await openStudents(page);
  await rows(page, [...SEED_ROWS, makeRow(PRIYA, WEB)]);
  await range(page, 1, 4, 4);
});

for (const [action, title, targetStatus] of [
  ['Complete', 'Complete Enrollment', 'COMPLETED'],
  ['Cancel', 'Cancel Enrollment', 'CANCELLED'],
] as const) {
  test(`removes an enrollment after an actual admin ${targetStatus} transition`, async ({ teacherPage: page }) => {
    await openStudents(page);
    await rows(page, SEED_ROWS);
    await logout(page);
    await signIn(page, 'ADMIN');
    await openAdminEnrollments(page);
    const target = adminRow(page, PRIYA, CS);
    await target.getByRole('button', { name: action, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(target.getByRole('cell', { name: targetStatus, exact: true })).toBeVisible();
    await logout(page);
    await signIn(page, 'TEACHER');
    await openStudents(page);
    await rows(page, SEED_ROWS.slice(0, 2));
    await range(page, 1, 2, 2);
  });
}

test('shows an actual admin enrollment date edit in the teacher list', async ({ adminPage: page }) => {
  await openAdminEnrollments(page);
  await adminRow(page, RAHUL, CS).getByRole('button', { name: 'Edit enrollment', exact: true }).click();
  await expect(heading(page, 'Edit Enrollment')).toBeVisible();
  await page.getByLabel('Enrollment Date', { exact: true }).fill('2026-11-30');
  await button(page, 'Update Enrollment').click();
  await expect(heading(page, 'Enrollment Details')).toBeVisible();
  await logout(page);
  await signIn(page, 'TEACHER');
  await openStudents(page);
  await expect(row(page, RAHUL, CS).getByRole('cell').nth(2)).toHaveText('Enrolled: 2026-11-30');
  await rows(page, [makeRow(RAHUL, CS, '2026-11-30'), SEED_ROWS[1], SEED_ROWS[2]]);
});

test('removes students from a course after an actual admin teacher reassignment', async ({ adminPage: page }) => {
  await navigateTo(page, 'ADMIN', 'Courses');
  const target = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'CS101', exact: true }) });
  await target.getByRole('button', { name: 'Edit Course', exact: true }).click();
  await page.getByLabel('Assign Teacher').selectOption('TCH002');
  await button(page, 'Update Course').click();
  await expect(heading(page, 'Course Details')).toBeVisible();
  await logout(page);
  await signIn(page, 'TEACHER');
  await openStudents(page);
  await rows(page, [SEED_ROWS[1]]);
  await range(page, 1, 1, 1);
});

test('shows initial loading state until student data resolves', async ({ teacherPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'students') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseStudentE2E: () => {
      teacherPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'TEACHER', 'My Students');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentE2E?: () => void }).__releaseStudentE2E?.());
  await ready(page);
  await rows(page, SEED_ROWS);
});

test('shows an initial service error and recovers via Try Again', async ({ teacherPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'students') throw new Error('Synthetic student service failure');
      return original(resource);
    };
    Object.assign(window, { __restoreStudentE2E: () => { teacherPortalService.getResources = original; } });
  });
  await navigateTo(page, 'TEACHER', 'My Students');
  await expect(errorState(page)).toContainText('Synthetic student service failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreStudentE2E?: () => void }).__restoreStudentE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again' }).click();
  await ready(page);
  await rows(page, SEED_ROWS);
});

test('supports navigation and search on a 390px mobile viewport without document overflow', async ({ teacherPage: page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStudents(page);
  await rows(page, SEED_ROWS);
  await search(page).fill('web');
  await rows(page, [SEED_ROWS[1]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    try { await teacherPortalService.getResources('students'); return null; }
    catch (e) {
      const error = e as { code: string; statusCode: number };
      return { code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}

for (const state of ['INACTIVE', 'MISSING'] as const) {
  test(`denies student data for a linked teacher profile that is ${state.toLowerCase()}`, async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { teacherState: state });
    await signIn(page, 'TEACHER');
    await navigateTo(page, 'TEACHER', 'My Students');
    await expect(errorState(page)).toContainText('No active teacher profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}

test('redirects anonymous route access and rejects direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.TEACHER.STUDENTS);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});

test('denies ADMIN access to the teacher student route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.STUDENTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});

test('denies STUDENT access to the teacher student route and mock service', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.STUDENTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
