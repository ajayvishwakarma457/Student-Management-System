import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { TeacherResource } from '../../../src/features/teacher-portal/types/teacher-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'My Courses', exact: true });
const row = (page: Page, code: string) => table(page).getByRole('row').filter({
  has: page.getByRole('cell', { name: code, exact: true }),
});
const search = (page: Page) => page.getByRole('textbox', { name: 'Search resources' });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter by status' });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => page.getByRole('button', { name: 'Next page', exact: true });
const previous = (page: Page) => page.getByRole('button', { name: 'Previous page', exact: true });
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load courses' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function ready(page: Page) {
  await expectPath(page, ROUTES.TEACHER.COURSES);
  await expect(heading(page, 'My Courses')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openCourses(page: Page) {
  await navigateTo(page, 'TEACHER', 'My Courses');
  await ready(page);
}
async function range(page: Page, start: number, end: number, total: number) {
  await expect(page.getByRole('navigation', { name: 'Table pagination' }))
    .toContainText(`Showing ${start}–${end} of ${total} records`);
}
async function codes(page: Page, expected: string[]) {
  if (expected.length === 0) {
    await expect(table(page).getByText('No assigned records found.', { exact: true })).toBeVisible();
    await expect(table(page).locator('tbody td')).toHaveCount(1);
  } else {
    await expect(table(page).locator('tbody tr td:nth-child(2)')).toHaveText(expected);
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
  courses?: Course[];
  subjects?: Subject[];
  teacherState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  // Only the fresh browser's Vite development repositories are mutated.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const teacherPath = '/src/mocks/teacher.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { teacherRepository } = await import(/* @vite-ignore */ teacherPath);
    for (const patch of input.coursePatches ?? []) {
      const item = academicRepository.courses.find((c: Course) => c.id === patch.id);
      if (!item) throw new Error('Missing course fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    academicRepository.courses.push(...(input.courses ?? []));
    academicRepository.subjects.push(...(input.subjects ?? []));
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
  await openCourses(page);
}
function course(id: string, overrides: Partial<Course> = {}): Course {
  return {
    id, code: id, name: `Synthetic course ${id}`, description: 'E2E fixture',
    teacherId: 'TCH001', status: 'ACTIVE', createdAt: STAMP, updatedAt: STAMP,
    ...overrides,
  };
}
function subject(id: string, courseId: string, overrides: Partial<Subject> = {}): Subject {
  return {
    id, code: id, name: `Synthetic subject ${id}`, description: 'E2E fixture',
    credits: 3, courseId, status: 'ACTIVE', createdAt: STAMP, updatedAt: STAMP,
    ...overrides,
  };
}
const MANY = Array.from({ length: 29 }, (_, i) => course(`EX-${String(i + 1).padStart(2, '0')}`, {
  name: i < 21 ? `Foundation ${i + 1}` : `Advanced ${i + 1}`,
  status: i % 2 === 0 ? 'ACTIVE' : 'INACTIVE',
}));
const ALL_CODES = ['CS101', 'WD101', ...MANY.map(c => c.code)];
const MANY_FIXTURE = { courses: [...MANY, course('FOREIGN-EX', { teacherId: 'TCH002', name: 'Foundation Foreign' })] };
const INACTIVE = { coursePatches: [{ id: 'CR002', status: 'INACTIVE' as const }] };

test('opens My Courses with a meaningful heading, preview notice and four columns', async ({ teacherPage: page }) => {
  await openCourses(page);
  await expect(page.getByText('View courses assigned to you.', { exact: true })).toBeVisible();
  await expect(page.getByText('Development preview — assigned resources only.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Course Name', 'Course Code', 'Details', 'Status']);
  await expect(status(page)).toHaveValue('ALL');
  await expect(size(page)).toHaveValue('10');
});

test('shows exactly the two assigned seed courses and their real values', async ({ teacherPage: page }) => {
  await openCourses(page);
  await codes(page, ['CS101', 'WD101']);
  await expect(row(page, 'CS101').getByRole('cell')).toHaveText(['Computer Science', 'CS101', '2 subjects', 'ACTIVE']);
  await expect(row(page, 'WD101').getByRole('cell')).toHaveText(['Web Development', 'WD101', '2 subjects', 'ACTIVE']);
  await range(page, 1, 2, 2);
});

test('excludes other-teacher courses even if search matches their exact name or code', async ({ teacherPage: page }) => {
  await openCourses(page);
  await expect(table(page).getByText('Mathematics', { exact: true })).toHaveCount(0);
  for (const term of ['Mathematics', 'MA101']) {
    await search(page).fill(term);
    await codes(page, []);
    await range(page, 0, 0, 0);
  }
});

test('ownership is determined by teacher ID, including new owned and foreign data', async ({ page }) => {
  await openSeeded(page, { courses: [course('OWN-101'), course('OTHER-101', { teacherId: 'TCH002' }), course('NO-TEACHER', { teacherId: 'missing' })] });
  await codes(page, ['CS101', 'WD101', 'OWN-101']);
  await expect(row(page, 'OWN-101')).toBeVisible();
  await range(page, 1, 3, 3);
});

test('correctly counts related subjects including inactive ones and excludes unrelated subjects', async ({ page }) => {
  await openSeeded(page, {
    courses: [course('ZERO-101')],
    subjects: [subject('OWN-A', 'CR001'), subject('OWN-I', 'CR001', { status: 'INACTIVE' }),
      subject('OTHER-A', 'CR003'), subject('ORPHAN-A', 'missing')],
  });
  await expect(row(page, 'CS101').getByRole('cell').nth(2)).toHaveText('4 subjects');
  await expect(row(page, 'WD101').getByRole('cell').nth(2)).toHaveText('2 subjects');
  await expect(row(page, 'ZERO-101').getByRole('cell').nth(2)).toHaveText('0 subjects');
});

test('retains inactive assigned courses with their true status', async ({ page }) => {
  await openSeeded(page, INACTIVE);
  await codes(page, ['CS101', 'WD101']);
  await expect(row(page, 'WD101').getByRole('cell').last()).toHaveText('INACTIVE');
  await expect(row(page, 'CS101').getByRole('cell').last()).toHaveText('ACTIVE');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE', 'INACTIVE']);
});

for (const [label, term, expected] of [
  ['partial course name', 'computer', ['CS101']],
  ['course code', 'wd101', ['WD101']],
  ['case and surrounding spaces', '  WEB DEVELopment  ', ['WD101']],
  ['subject-count details', '2 subjects', ['CS101', 'WD101']],
] as const) {
  test(`searches by ${label}`, async ({ teacherPage: page }) => {
    await openCourses(page);
    await search(page).fill(term);
    await codes(page, [...expected]);
    await range(page, 1, expected.length, expected.length);
  });
}

test('shows empty state and zero pagination when search has no match, then recovers on clear', async ({ teacherPage: page }) => {
  await openCourses(page);
  await search(page).fill('not-an-assigned-course');
  await codes(page, []);
  await range(page, 0, 0, 0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  await search(page).clear();
  await codes(page, ['CS101', 'WD101']);
  await range(page, 1, 2, 2);
});

test('whitespace-only search is equivalent to no search', async ({ teacherPage: page }) => {
  await openCourses(page);
  await search(page).fill('   ');
  await codes(page, ['CS101', 'WD101']);
});

test('filters ACTIVE, INACTIVE and All Statuses without leaking foreign records', async ({ page }) => {
  await openSeeded(page, { ...INACTIVE, courses: [course('FOREIGN-I', { teacherId: 'TCH002', status: 'INACTIVE' })] });
  await status(page).selectOption('ACTIVE');
  await codes(page, ['CS101']);
  await range(page, 1, 1, 1);
  await status(page).selectOption('INACTIVE');
  await codes(page, ['WD101']);
  await range(page, 1, 1, 1);
  await status(page).selectOption('ALL');
  await codes(page, ['CS101', 'WD101']);
  await range(page, 1, 2, 2);
});

test('combines search and status with AND semantics and recovers after clearing either control', async ({ page }) => {
  await openSeeded(page, INACTIVE);
  await search(page).fill('web');
  await status(page).selectOption('ACTIVE');
  await codes(page, []);
  await range(page, 0, 0, 0);
  await status(page).selectOption('INACTIVE');
  await codes(page, ['WD101']);
  await search(page).clear();
  await codes(page, ['WD101']);
  await status(page).selectOption('ALL');
  await codes(page, ['CS101', 'WD101']);
});

test('does not offer status options belonging only to other teachers', async ({ page }) => {
  await openSeeded(page, { coursePatches: [{ id: 'CR003', status: 'INACTIVE' }] });
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'ACTIVE']);
});

test('shows correct no-assignment state without offering foreign statuses', async ({ page }) => {
  await openSeeded(page, { coursePatches: [{ id: 'CR001', teacherId: 'TCH002' }, { id: 'CR002', teacherId: 'TCH002' }] });
  await codes(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
});

test('disables both page controls for a single page', async ({ teacherPage: page }) => {
  await openCourses(page);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  await range(page, 1, 2, 2);
});

test('traverses all 31 owned courses exactly once and navigates backwards', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  for (let index = 0; index < 4; index++) {
    const start = index * 10;
    await codes(page, ALL_CODES.slice(start, start + 10));
    await range(page, start + 1, Math.min(start + 10, 31), 31);
    if (index < 3) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeEnabled();
  await previous(page).click();
  await codes(page, ALL_CODES.slice(20, 30));
  await range(page, 21, 30, 31);
});

test('supports every page size and resets to the first page when changed', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await expect(size(page).getByRole('option')).toHaveText(['10 rows', '25 rows', '50 rows', '100 rows']);
  await next(page).click();
  await next(page).click();
  await size(page).selectOption('25');
  await codes(page, ALL_CODES.slice(0, 25));
  await range(page, 1, 25, 31);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await codes(page, ALL_CODES.slice(25));
  await range(page, 26, 31, 31);
  for (const limit of ['50', '100']) {
    await size(page).selectOption(limit);
    await codes(page, ALL_CODES);
    await range(page, 1, 31, 31);
    await expect(next(page)).toBeDisabled();
  }
  await size(page).selectOption('10');
  await codes(page, ALL_CODES.slice(0, 10));
});

test('resets pagination on search even if the filtered result still has multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await search(page).fill('Foundation');
  const expected = MANY.slice(0, 21).map(c => c.code);
  await codes(page, expected.slice(0, 10));
  await range(page, 1, 10, 21);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await codes(page, expected.slice(10, 20));
  await search(page).clear();
  await codes(page, ALL_CODES.slice(0, 10));
});

test('resets pagination on status selection and counts only filtered owned courses', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await status(page).selectOption('INACTIVE');
  const expected = MANY.filter(c => c.status === 'INACTIVE').map(c => c.code);
  await codes(page, expected.slice(0, 10));
  await range(page, 1, 10, 14);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await codes(page, expected.slice(10));
  await range(page, 11, 14, 14);
  await status(page).selectOption('ALL');
  await codes(page, ALL_CODES.slice(0, 10));
});

test('course view is read-only and its filtering does not mutate the academic repository', async ({ teacherPage: page }) => {
  const snapshot = () => page.evaluate(async () => {
    const path = '/src/mocks/academic.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(academicRepository);
  });
  const before = await snapshot();
  await openCourses(page);
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /add course|create course|edit course|delete course|assign teacher/i })).toHaveCount(0);
  await search(page).fill('web');
  await status(page).selectOption('ACTIVE');
  await codes(page, ['WD101']);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await openCourses(page);
  await codes(page, ['CS101', 'WD101']);
  expect(await snapshot()).toEqual(before);
});

test('mock service returns detached course records instead of mutable repository references', async ({ teacherPage: page }) => {
  const result = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const first = await teacherPortalService.getResources('courses');
    first[0].name = 'E2E mutated copy';
    first[0].course = 'E2E modified code';
    first.pop();
    return teacherPortalService.getResources('courses');
  });
  expect(result).toEqual([
    { id: 'CR001', name: 'Computer Science', course: 'CS101', description: '2 subjects', status: 'ACTIVE' },
    { id: 'CR002', name: 'Web Development', course: 'WD101', description: '2 subjects', status: 'ACTIVE' },
  ]);
  await openCourses(page);
  await codes(page, ['CS101', 'WD101']);
});

test('reflects actual admin course creation and reassignment on subsequent teacher sign-ins', async ({ teacherPage: page }) => {
  await openCourses(page);
  await codes(page, ['CS101', 'WD101']);
  await logout(page);
  await signIn(page, 'ADMIN');
  await navigateTo(page, 'ADMIN', 'Courses');
  await expect(heading(page, 'Course Management')).toBeVisible();
  await button(page, 'Add Course').click();
  await page.getByLabel('Course Code').fill('E2E-MY-COURSE');
  await page.getByLabel('Course Name').fill('My Course Assignment E2E');
  await page.getByLabel('Assign Teacher').selectOption('TCH001');
  await page.getByLabel('Description').fill('Synthetic cross-portal fixture');
  await button(page, 'Create Course').click();
  await expect(heading(page, 'Course Details')).toBeVisible();
  await logout(page);
  await signIn(page, 'TEACHER');
  await openCourses(page);
  await expect(row(page, 'E2E-MY-COURSE').getByRole('cell')).toHaveText(['My Course Assignment E2E', 'E2E-MY-COURSE', '0 subjects', 'ACTIVE']);
  await range(page, 1, 3, 3);
  await logout(page);
  await signIn(page, 'ADMIN');
  await navigateTo(page, 'ADMIN', 'Courses');
  const adminRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'E2E-MY-COURSE', exact: true }) });
  await adminRow.getByRole('button', { name: 'Edit Course', exact: true }).click();
  await page.getByLabel('Assign Teacher').selectOption('TCH002');
  await button(page, 'Update Course').click();
  await expect(heading(page, 'Course Details')).toBeVisible();
  await logout(page);
  await signIn(page, 'TEACHER');
  await openCourses(page);
  await codes(page, ['CS101', 'WD101']);
  await range(page, 1, 2, 2);
});

test('shows initial loading state until course data resolves', async ({ teacherPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'courses') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseCourseE2E: () => {
      teacherPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'TEACHER', 'My Courses');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseCourseE2E?: () => void }).__releaseCourseE2E?.());
  await ready(page);
  await codes(page, ['CS101', 'WD101']);
});

test('shows an initial service error and recovers via Try Again', async ({ teacherPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'courses') throw new Error('Synthetic course service failure');
      return original(resource);
    };
    Object.assign(window, { __restoreCourseE2E: () => { teacherPortalService.getResources = original; } });
  });
  await navigateTo(page, 'TEACHER', 'My Courses');
  await expect(errorState(page)).toContainText('Synthetic course service failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreCourseE2E?: () => void }).__restoreCourseE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again' }).click();
  await ready(page);
  await codes(page, ['CS101', 'WD101']);
});

test('supports navigation and search on a 390px mobile viewport without document overflow', async ({ teacherPage: page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openCourses(page);
  await codes(page, ['CS101', 'WD101']);
  await search(page).fill('web');
  await codes(page, ['WD101']);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    try { await teacherPortalService.getResources('courses'); return null; }
    catch (e) {
      const error = e as { code: string; statusCode: number };
      return { code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}

for (const state of ['INACTIVE', 'MISSING'] as const) {
  test(`denies course data for a ${state.toLowerCase()} linked teacher profile`, async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { teacherState: state });
    await signIn(page, 'TEACHER');
    await navigateTo(page, 'TEACHER', 'My Courses');
    await expect(errorState(page)).toContainText('No active teacher profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}

test('redirects anonymous route access and rejects direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.TEACHER.COURSES);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});

test('denies ADMIN access to the teacher course route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.COURSES);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});

test('denies STUDENT access to the teacher course route and mock service', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.COURSES);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
