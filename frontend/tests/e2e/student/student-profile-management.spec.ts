import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Student } from '../../../src/features/students/types/student.types';
import type { StudentProfile, StudentProfileInput } from '../../../src/features/student-profiles/types/student-profile.types';
import type { StudentPortalProfile } from '../../../src/features/student-portal/types/student-portal.types';

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const content = (page: Page) => page.getByRole('main');
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load student profile' });
const DEFAULT_PROFILE: StudentPortalProfile = {
  id: 'ST001', name: 'Rahul Sharma', rollNumber: 'ROLL001',
  email: credentialsFor('STUDENT').email, status: 'ACTIVE',
};
const fieldLabels = ['Student ID', 'Full Name', 'Roll Number', 'Account Email', 'Role'];
async function ready(page: Page) {
  await expectPath(page, ROUTES.STUDENT.PROFILE);
  await expect(heading(page, 'My Profile')).toBeVisible();
  await expect(heading(page, 'Personal Information')).toBeVisible();
}
async function openProfile(page: Page) {
  await navigateTo(page, 'STUDENT', 'My Profile');
  await ready(page);
}
async function fields(page: Page, profile: StudentPortalProfile) {
  const dl = content(page).locator('dl');
  await expect(dl.locator('dt')).toHaveText(fieldLabels);
  await expect(dl.locator('dd')).toHaveText([profile.id, profile.name, profile.rollNumber, profile.email, 'STUDENT']);
  await expect(heading(page, profile.name)).toBeVisible();
  await expect(content(page).getByText(profile.status, { exact: true })).toBeVisible();
}
test('regression: opens My Profile using the dedicated read-only student portal page', async ({ studentPage: page }) => {
  await openProfile(page);
  await expect(page.getByText('View your personal account information.', { exact: true })).toBeVisible();
  await fields(page, DEFAULT_PROFILE);
  await expect(page.getByRole('heading', { name: 'Student Profile', exact: true })).toHaveCount(0);
  await expect(page.getByText('Profile unavailable', { exact: true })).toHaveCount(0);
});

const DEFAULT_ADMIN_INPUT: StudentProfileInput = {
  dateOfBirth: '2005-05-15', gender: 'MALE', phone: '+12025550101',
  address: 'Synthetic address', guardianName: 'Synthetic guardian', guardianPhone: '+12025550102',
};
const RAHUL = DEFAULT_PROFILE.name;
const PRIYA = 'Priya Patel';
const OTHER_PRIVATE = {
  id: 'E2E-OTHER-PROFILE', studentId: 'ST002', dateOfBirth: '2006-01-02',
  gender: 'FEMALE', phone: '+12025550104', address: 'Other synthetic address',
  guardianName: 'Other synthetic guardian', guardianPhone: '+12025550105',
  createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-01T09:00:00Z',
} satisfies StudentProfile;

interface Fixture {
  studentPatches?: (Partial<Student> & Pick<Student, 'id'>)[];
  removeStudents?: string[];
  removeProfiles?: string[];
  profiles?: StudentProfile[];
  reorder?: boolean;
}
async function seed(page: Page, fixture: Fixture) {
  // All records are synthetic fixtures in the isolated development SPA.
  await page.evaluate(async input => {
    const path = '/src/mocks/student.repository.ts';
    const { studentRepository } = await import(/* @vite-ignore */ path);
    for (const patch of input.studentPatches ?? []) {
      const student = studentRepository.students.find((s: Student) => s.id === patch.id);
      if (!student) throw new Error('Missing fixture ' + patch.id);
      Object.assign(student, patch);
    }
    studentRepository.students = studentRepository.students.filter((s: Student) => !input.removeStudents?.includes(s.id));
    studentRepository.profiles = studentRepository.profiles.filter((p: StudentProfile) => !input.removeProfiles?.includes(p.studentId));
    studentRepository.profiles.push(...(input.profiles ?? []));
    if (input.reorder) studentRepository.students.reverse();
  }, fixture);
}
async function signIn(page: Page, role: Role) {
  await expectLoginPage(page);
  const credentials = credentialsFor(role);
  await page.getByLabel('Email address', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await button(page, 'Sign In').click();
  await expectDashboard(page, role);
}
async function openSeeded(page: Page, fixture: Fixture, name = RAHUL) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'STUDENT');
  await expect(heading(page, 'Welcome, ' + name)).toBeVisible();
  await openProfile(page);
}
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}
async function getProfile(page: Page): Promise<StudentPortalProfile> {
  return page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    return studentPortalService.getProfile();
  });
}
async function snapshot(page: Page): Promise<{ students: Student[]; profiles: StudentProfile[] }> {
  return page.evaluate(async () => {
    const path = '/src/mocks/student.repository.ts';
    const { studentRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(studentRepository);
  });
}
async function expectProfileDenied(page: Page, message: string) {
  await expect(errorState(page)).toContainText(message);
  await expect(heading(page, 'My Profile')).toHaveCount(0);
  await expect(heading(page, 'Personal Information')).toHaveCount(0);
  await expect(content(page).locator('dl')).toHaveCount(0);
  await expect(button(page, 'Try Again')).toBeVisible();
}
async function expectServiceDenied(page: Page, message: string) {
  const denied = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    try { await studentPortalService.getProfile(); return null; }
    catch (e) {
      const err = e as { code: string; statusCode: number; message: string };
      return { code: err.code, statusCode: err.statusCode, message: err.message };
    }
  });
  expect(denied).toEqual({ code: 'FORBIDDEN', statusCode: 403, message });
}
const NO_LINK = 'No active student profile linked to this account.';
const WRONG_ROLE = 'Student access required.';

test('displays student identity, initials, roll number and active badge rather than mock account display name', async ({ studentPage: page }) => {
  await openProfile(page);
  await fields(page, DEFAULT_PROFILE);
  await expect(content(page).locator('[aria-label="Rahul Sharma"]')).toHaveText('RS');
  await expect(content(page).getByText('ROLL001', { exact: true })).toHaveCount(2);
  await expect(content(page).getByText('Demo Student', { exact: true })).toHaveCount(0);
});
test('displays authentication account email, not the academic student contact email', async ({ studentPage: page }) => {
  await openProfile(page);
  await expect(content(page).locator('dd').nth(3)).toHaveText(credentialsFor('STUDENT').email);
  await expect(content(page).getByText('rahul@example.com', { exact: true })).toHaveCount(0);
  expect(await getProfile(page)).toEqual(DEFAULT_PROFILE);
});
test('resolves signed-in identity by mapped student ID even when repository order and other student names change', async ({ page }) => {
  await openSeeded(page, { reorder: true, studentPatches: [{ id: 'ST002', firstName: 'Rahul', lastName: 'Sharma' }] });
  await fields(page, DEFAULT_PROFILE);
  await expect(content(page).getByText('ROLL002', { exact: true })).toHaveCount(0);
});
test('ignores query-string attempts to request another student’s profile', async ({ studentPage: page }) => {
  await openProfile(page);
  await navigateWithinApp(page, ROUTES.STUDENT.PROFILE + '?studentId=ST002&id=ST002');
  await ready(page);
  await fields(page, DEFAULT_PROFILE);
  await expect(content(page).getByText(PRIYA, { exact: true })).toHaveCount(0);
  await expect(content(page).getByText('ROLL002', { exact: true })).toHaveCount(0);
});
test('shows only five allowed personal fields and does not expose contact, guardian or date-of-birth records', async ({ page }) => {
  await openSeeded(page, { profiles: [OTHER_PRIVATE] });
  await fields(page, DEFAULT_PROFILE);
  for (const hidden of ['Date of Birth', 'Gender', 'Phone', 'Address', 'Guardian Name', 'Guardian Phone',
    'Demo Guardian', 'Demo Student Address', '2005-05-15', '+12025550101', '+12025550102',
    OTHER_PRIVATE.address, OTHER_PRIVATE.guardianName, OTHER_PRIVATE.phone, OTHER_PRIVATE.guardianPhone,
    PRIYA, 'ROLL002', 'priya@example.com']) {
    await expect(content(page).getByText(hidden, { exact: true })).toHaveCount(0);
  }
  expect(Object.keys(await getProfile(page)).sort()).toEqual(['email', 'id', 'name', 'rollNumber', 'status']);
});
test('does not require the separate admin-maintained demographic profile to display account details', async ({ page }) => {
  await openSeeded(page, { removeProfiles: ['ST001'] });
  await fields(page, DEFAULT_PROFILE);
  expect((await snapshot(page)).profiles.some(p => p.studentId === 'ST001')).toBe(false);
});
test('displays current academic name and roll number but keeps authentication account email', async ({ page }) => {
  const updated = { ...DEFAULT_PROFILE, name: 'Aarav Joshi', rollNumber: 'E2E-ROLL-001' };
  await openSeeded(page, { studentPatches: [{ id: 'ST001', firstName: 'Aarav', lastName: 'Joshi', rollNumber: updated.rollNumber, email: 'new-academic@example.test' }] }, updated.name);
  await fields(page, updated);
  await expect(content(page).locator('[aria-label="Aarav Joshi"]')).toHaveText('AJ');
  await expect(content(page).getByText('new-academic@example.test', { exact: true })).toHaveCount(0);
});
test('is read-only and does not mutate student or demographic records through navigation', async ({ studentPage: page }) => {
  await openProfile(page);
  const before = await snapshot(page);
  await expect(content(page).getByRole('button', { name: /edit|save|delete|update|create/i })).toHaveCount(0);
  await expect(content(page).locator('input, textarea, select, [contenteditable="true"]')).toHaveCount(0);
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await navigateTo(page, 'STUDENT', 'My Courses');
  await expectPath(page, ROUTES.STUDENT.COURSES);
  await openProfile(page);
  await fields(page, DEFAULT_PROFILE);
  expect(await snapshot(page)).toEqual(before);
});
test('returns a detached profile summary, not a mutable student repository record', async ({ studentPage: page }) => {
  await openProfile(page);
  const before = await snapshot(page);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const profile = await studentPortalService.getProfile();
    profile.name = 'Unauthorized mutation';
    profile.rollNumber = 'FORGED-ROLL';
    profile.email = 'forged@example.test';
    profile.status = 'INACTIVE';
  });
  expect(await getProfile(page)).toEqual(DEFAULT_PROFILE);
  expect(await snapshot(page)).toEqual(before);
  await fields(page, DEFAULT_PROFILE);
});
test('rejects direct calls to admin-only student and demographic profile read/write services', async ({ studentPage: page }) => {
  await openProfile(page);
  const before = await snapshot(page);
  const errors = await page.evaluate(async input => {
    const studentPath = '/src/features/students/services/student.service.ts';
    const profilePath = '/src/features/student-profiles/services/student-profile.service.ts';
    const { studentService } = await import(/* @vite-ignore */ studentPath);
    const { studentProfileService } = await import(/* @vite-ignore */ profilePath);
    const personal = { firstName: 'Test', lastName: 'Student', email: 'forged@example.test', rollNumber: 'FORGED-ROLL' };
    const errors = [];
    for (const operation of [
      () => studentService.getStudents({ search: '', status: 'ALL', page: 1, limit: 10 }),
      () => studentService.getStudent('ST002'),
      () => studentService.createStudent(personal),
      () => studentService.updateStudent('ST001', personal),
      () => studentService.updateStatus('ST001', 'INACTIVE'),
      () => studentService.deleteStudent('ST001'),
      () => studentProfileService.getProfile('ST001'),
      () => studentProfileService.getProfile('ST002'),
      () => studentProfileService.createProfile('ST002', input),
      () => studentProfileService.updateProfile('ST001', input),
      () => studentProfileService.deleteProfile('ST001'),
    ]) {
      try { await operation(); errors.push(null); }
      catch (e) { const err = e as { code: string; statusCode: number }; errors.push({ code: err.code, statusCode: err.statusCode }); }
    }
    return errors;
  }, DEFAULT_ADMIN_INPUT);
  expect(errors).toEqual(Array(11).fill({ code: 'FORBIDDEN', statusCode: 403 }));
  expect(await snapshot(page)).toEqual(before);
  await fields(page, DEFAULT_PROFILE);
});
test('student cannot open the Admin demographic profile route, even for their own student ID', async ({ studentPage: page }) => {
  await openProfile(page);
  await navigateWithinApp(page, '/admin/students/ST001/profile');
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(button(page, 'Edit Profile')).toHaveCount(0);
  await expect(button(page, 'Delete Profile')).toHaveCount(0);
});

for (const state of ['INACTIVE', 'MISSING'] as const) {
  test('denies account profile for ' + state.toLowerCase() + ' linked student record', async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, state === 'INACTIVE' ? { studentPatches: [{ id: 'ST001', status: 'INACTIVE' }] } : { removeStudents: ['ST001'] });
    await signIn(page, 'STUDENT');
    await expect(page.getByRole('alert').filter({ hasText: 'Unable to load student dashboard' })).toBeVisible();
    await navigateTo(page, 'STUDENT', 'My Profile');
    await expectProfileDenied(page, NO_LINK);
    await expectServiceDenied(page, NO_LINK);
  });
}
test('denies an authenticated but unmapped synthetic student identity without falling back to another student', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await page.evaluate(async () => {
    const path = '/src/stores/auth.store.ts';
    const { useAuthStore } = await import(/* @vite-ignore */ path);
    await useAuthStore.getState().setSession({
      user: { id: 'E2E-UNMAPPED', name: 'Synthetic Unmapped', email: 'unmapped@example.test', role: 'STUDENT' },
      expiresAt: Date.now() + 60_000,
    });
  });
  await expectDashboard(page, 'STUDENT');
  await expect(page.getByRole('alert').filter({ hasText: 'Unable to load student dashboard' })).toBeVisible();
  await navigateTo(page, 'STUDENT', 'My Profile');
  await expectProfileDenied(page, NO_LINK);
  await expectServiceDenied(page, NO_LINK);
});
test('shows profile loader while service waits and displays data after release', async ({ studentPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getProfile.bind(studentPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    studentPortalService.getProfile = async () => { await gate; return original(); };
    Object.assign(window, { __releaseStudentProfileE2E: () => { studentPortalService.getProfile = original; release(); } });
  });
  await navigateTo(page, 'STUDENT', 'My Profile');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(content(page).locator('dl')).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentProfileE2E?: () => void }).__releaseStudentProfileE2E?.());
  await ready(page);
  await fields(page, DEFAULT_PROFILE);
});
test('shows initial service failure and recovers on Try Again without stale profile data', async ({ studentPage: page }) => {
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getProfile.bind(studentPortalService);
    studentPortalService.getProfile = async () => { throw new Error('Synthetic profile service failure'); };
    Object.assign(window, { __restoreStudentProfileE2E: () => { studentPortalService.getProfile = original; } });
  });
  await navigateTo(page, 'STUDENT', 'My Profile');
  await expectProfileDenied(page, 'Synthetic profile service failure');
  await page.evaluate(() => (window as Window & { __restoreStudentProfileE2E?: () => void }).__restoreStudentProfileE2E?.());
  await button(page, 'Try Again').click();
  await ready(page);
  await fields(page, DEFAULT_PROFILE);
});
test('supports mobile navigation and readable profile fields without main-content overflow at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(ROUTES.LOGIN);
  await signIn(page, 'STUDENT');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await openProfile(page);
  await fields(page, DEFAULT_PROFILE);
  await expect.poll(() => content(page).evaluate(main => main.scrollWidth <= main.clientWidth)).toBe(true);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
});
test('redirects anonymous direct profile-route access and denies mock service', async ({ page }) => {
  await page.goto(ROUTES.STUDENT.PROFILE);
  await expectLoginPage(page);
  await expectServiceDenied(page, WRONG_ROLE);
});
test('clears student profile after logout and denies direct profile navigation', async ({ studentPage: page }) => {
  await openProfile(page);
  await fields(page, DEFAULT_PROFILE);
  await logout(page);
  await expectServiceDenied(page, WRONG_ROLE);
  await navigateWithinApp(page, ROUTES.STUDENT.PROFILE);
  await expectLoginPage(page);
  await expect(page.getByText('ROLL001', { exact: true })).toHaveCount(0);
});
test('denies ADMIN access to student profile route and service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.PROFILE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expectServiceDenied(page, WRONG_ROLE);
});
test('denies TEACHER access to student profile route and service', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.PROFILE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expectServiceDenied(page, WRONG_ROLE);
});

const adminRow = (page: Page, roll: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name: roll, exact: true }) });
async function openAdminStudents(page: Page, fixture: Fixture = {}) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'ADMIN');
  await expect(heading(page, 'Admin Dashboard')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Dashboard statistics', exact: true })).toBeVisible();
  await navigateTo(page, 'ADMIN', 'Students');
  await expect(heading(page, 'Student Management')).toBeVisible();
  await expect(adminRow(page, 'ROLL001')).toBeVisible();
}
async function switchToStudent(page: Page, expected?: StudentPortalProfile) {
  await logout(page);
  await signIn(page, 'STUDENT');
  if (expected) await expect(heading(page, 'Welcome, ' + expected.name)).toBeVisible();
  else await expect(page.getByRole('alert').filter({ hasText: 'Unable to load student dashboard' })).toBeVisible();
  await navigateTo(page, 'STUDENT', 'My Profile');
  if (expected) {
    await ready(page);
    await fields(page, expected);
  } else {
    await expectProfileDenied(page, NO_LINK);
    await expectServiceDenied(page, NO_LINK);
  }
}
test('actual Admin student edit updates personal name and roll number, not the account email', async ({ page }) => {
  await openAdminStudents(page);
  await adminRow(page, 'ROLL001').getByRole('button', { name: 'Edit student', exact: true }).click();
  await expect(heading(page, 'Edit Student')).toBeVisible();
  await page.getByLabel('First Name', { exact: true }).fill('Ajit');
  await page.getByLabel('Last Name', { exact: true }).fill('Mehta');
  await page.getByLabel('Email Address', { exact: true }).fill('changed-academic@example.test');
  await page.getByLabel('Roll Number', { exact: true }).fill('E2E-ROLL-202');
  await button(page, 'Update Student').click();
  await expect(heading(page, 'Ajit Mehta')).toBeVisible();
  await switchToStudent(page, { ...DEFAULT_PROFILE, name: 'Ajit Mehta', rollNumber: 'E2E-ROLL-202' });
  await expect(content(page).getByText('changed-academic@example.test', { exact: true })).toHaveCount(0);
});
test('actual Admin edits to another student do not change signed-in student profile', async ({ page }) => {
  await openAdminStudents(page);
  await adminRow(page, 'ROLL002').getByRole('button', { name: 'Edit student', exact: true }).click();
  await expect(heading(page, 'Edit Student')).toBeVisible();
  await page.getByLabel('First Name', { exact: true }).fill('Renamed');
  await page.getByLabel('Roll Number', { exact: true }).fill('E2E-OTHER-ROLL');
  await button(page, 'Update Student').click();
  await expect(heading(page, 'Renamed Patel')).toBeVisible();
  await switchToStudent(page, DEFAULT_PROFILE);
  await expect(content(page).getByText('E2E-OTHER-ROLL', { exact: true })).toHaveCount(0);
});
test('actual Admin deactivation prevents student profile access', async ({ page }) => {
  await openAdminStudents(page);
  await adminRow(page, 'ROLL001').getByRole('button', { name: 'Deactivate', exact: true }).click();
  await button(page, 'Confirm').click();
  await expect(adminRow(page, 'ROLL001').getByRole('cell', { name: 'INACTIVE', exact: true })).toBeVisible();
  await switchToStudent(page);
});
test('actual Admin reactivation restores student profile access', async ({ page }) => {
  await openAdminStudents(page, { studentPatches: [{ id: 'ST001', status: 'INACTIVE' }] });
  await adminRow(page, 'ROLL001').getByRole('button', { name: 'Activate', exact: true }).click();
  await button(page, 'Confirm').click();
  await expect(adminRow(page, 'ROLL001').getByRole('cell', { name: 'ACTIVE', exact: true })).toBeVisible();
  await switchToStudent(page, DEFAULT_PROFILE);
});
test('Admin demographic profile route remains functional and its deletion leaves portal identity intact', async ({ page }) => {
  await openAdminStudents(page);
  await adminRow(page, 'ROLL001').getByRole('button', { name: 'View student', exact: true }).click();
  await button(page, 'View Profile').click();
  await expectPath(page, '/admin/students/ST001/profile');
  await expect(heading(page, 'Student Profile')).toBeVisible();
  await expect(page.getByText('Demo Guardian', { exact: true })).toBeVisible();
  await expect(button(page, 'Edit Profile')).toBeVisible();
  await button(page, 'Delete Profile').click();
  await button(page, 'Confirm Delete').click();
  await expect(button(page, 'Save Profile')).toBeVisible();
  await switchToStudent(page, DEFAULT_PROFILE);
  expect((await snapshot(page)).profiles.some(p => p.studentId === 'ST001')).toBe(false);
});
