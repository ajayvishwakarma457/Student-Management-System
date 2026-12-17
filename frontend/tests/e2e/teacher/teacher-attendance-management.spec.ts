import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { Attendance, AttendanceStatus } from '../../../src/features/attendance/types/attendance.types';
import type { TeacherResource } from '../../../src/features/teacher-portal/types/teacher-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Student Attendance', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search resources' });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter by status' });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => page.getByRole('button', { name: 'Next page', exact: true });
const previous = (page: Page) => page.getByRole('button', { name: 'Previous page', exact: true });
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load attendance' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function ready(page: Page) {
  await expectPath(page, ROUTES.TEACHER.ATTENDANCE);
  await expect(heading(page, 'Student Attendance')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openAttendance(page: Page) {
  await navigateTo(page, 'TEACHER', 'Attendance');
  await ready(page);
}
async function range(page: Page, start: number, end: number, total: number) {
  await expect(page.getByRole('navigation', { name: 'Table pagination' }))
    .toContainText(`Showing ${start}–${end} of ${total} records`);
}
type AttendanceRow = [string, string, string, string];
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const DS = 'Data Structures';
const REACT = 'React.js';
const ALGO = 'Algorithms';
const DATE = '2026-12-01';
const makeRow = (name: string, subject: string, date: string, status: AttendanceStatus): AttendanceRow => [name, subject, date, status];
async function rows(page: Page, expected: AttendanceRow[]) {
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
  subjectPatches?: (Partial<Subject> & Pick<Subject, 'id'>)[];
  studentPatches?: (Partial<Student> & Pick<Student, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  subjects?: Subject[];
  enrollments?: Enrollment[];
  attendance?: Attendance[];
  teacherState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const studentPath = '/src/mocks/student.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const teacherPath = '/src/mocks/teacher.repository.ts';
    const attendancePath = '/src/mocks/attendance.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { teacherRepository } = await import(/* @vite-ignore */ teacherPath);
    const { attendanceRepository } = await import(/* @vite-ignore */ attendancePath);
    for (const patch of input.coursePatches ?? []) {
      const item = academicRepository.courses.find((c: Course) => c.id === patch.id);
      if (!item) throw new Error('Missing course fixture: ' + patch.id);
      Object.assign(item, patch);
    }
    for (const patch of input.subjectPatches ?? []) {
      const item = academicRepository.subjects.find((s: Subject) => s.id === patch.id);
      if (!item) throw new Error('Missing subject fixture: ' + patch.id);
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
    academicRepository.subjects.push(...(input.subjects ?? []));
    enrollmentRepository.enrollments.push(...(input.enrollments ?? []));
    attendanceRepository.records.push(...(input.attendance ?? []));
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
  await openAttendance(page);
}
function attendance(id: string, status: AttendanceStatus, overrides: Partial<Attendance> = {}): Attendance {
  return { id, studentId: 'ST001', enrollmentId: 'EN001', subjectId: 'SB001', date: DATE,
    status, remarks: 'Synthetic private note', createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const BASE = [
  attendance('E2E-P1', 'PRESENT'),
  attendance('E2E-A1', 'ABSENT', { studentId: 'ST002', enrollmentId: 'EN003' }),
  attendance('E2E-L1', 'LATE', { subjectId: 'SB003', enrollmentId: 'EN002', date: '2026-12-02' }),
  attendance('E2E-X1', 'EXCUSED', { subjectId: 'SB002', date: '2026-12-03' }),
  attendance('E2E-P2', 'PRESENT', { date: '2026-12-04' }),
  attendance('E2E-A2', 'ABSENT', { subjectId: 'SB002', studentId: 'ST002', enrollmentId: 'EN003', date: '2026-12-04' }),
];
const BASE_ROWS = [
  makeRow(RAHUL, DS, DATE, 'PRESENT'),
  makeRow(PRIYA, DS, DATE, 'ABSENT'),
  makeRow(RAHUL, REACT, '2026-12-02', 'LATE'),
  makeRow(RAHUL, ALGO, '2026-12-03', 'EXCUSED'),
  makeRow(RAHUL, DS, '2026-12-04', 'PRESENT'),
  makeRow(PRIYA, ALGO, '2026-12-04', 'ABSENT'),
];
const BASE_FIXTURE = { attendance: BASE };
const STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;
const FOREIGN_SUBJECT: Subject = { id: 'E2E-MATH', code: 'E2E-MATH', name: 'Foreign Mathematics', description: '',
  courseId: 'CR003', credits: 3, status: 'ACTIVE', createdAt: STAMP, updatedAt: STAMP };
const FOREIGN_ENROLLMENT: Enrollment = { id: 'E2E-FOREIGN-EN', studentId: 'ST001', courseId: 'CR003',
  status: 'ACTIVE', notes: '', enrollmentDate: DATE, createdAt: STAMP, updatedAt: STAMP };
const MANY = Array.from({ length: 30 }, (_, i) => {
  // Distinct valid student-subject-date combinations, 22 DS rows across two
  // students and the remainder Web Development subjects. Dates are synthetic.
  const date = `2026-12-${String(5 + Math.floor(i / 2)).padStart(2,'0')}`;
  return attendance(`E2E-MANY-${i+1}`, STATUSES[i % 4], {
    date, studentId: i >= 22 || i % 2 === 0 ? 'ST001' : 'ST002',
    enrollmentId: i >= 22 ? 'EN002' : i % 2 === 0 ? 'EN001' : 'EN003',
    subjectId: i >= 22 ? (i % 2 === 0 ? 'SB003' : 'SB004') : 'SB001',
  });
});
const MANY_ROWS = MANY.map(r => makeRow(
  r.studentId === 'ST001' ? RAHUL : PRIYA,
  r.subjectId === 'SB003' ? REACT : r.subjectId === 'SB004' ? 'Node.js' : DS, r.date, r.status,
));
const ALL_ROWS = [...BASE_ROWS, ...MANY_ROWS];
const MANY_FIXTURE = { attendance: [...BASE, ...MANY, attendance('E2E-INVALID', 'ABSENT', { subjectId: 'missing' })] };

test('renders the initial empty attendance page with correct labels and controls', async ({ teacherPage: page }) => {
  await openAttendance(page);
  await expect(page.getByText('View attendance for your assigned subjects.', { exact: true })).toBeVisible();
  await expect(page.getByText('Development preview — assigned resources only.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Student Name', 'Subject', 'Details', 'Status']);
  await expect(status(page)).toHaveValue('ALL');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(size(page)).toHaveValue('10');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('shows all six valid records with accurate student, subject, date and status labels', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await range(page, 1, 6, 6);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', ...STATUSES]);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('preserves multiple attendance records for the same student, subject and different dates', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('Rahul Sharma Data Structures');
  await rows(page, [BASE_ROWS[0], BASE_ROWS[4]]);
  await range(page, 1, 2, 2);
});

test('excludes a correctly linked other-teacher attendance record for a shared student', async ({ page }) => {
  await openSeeded(page, { subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT],
    attendance: [...BASE, attendance('FOREIGN', 'ABSENT', { subjectId: FOREIGN_SUBJECT.id, enrollmentId: FOREIGN_ENROLLMENT.id })] });
  await rows(page, BASE_ROWS);
  await search(page).fill('Foreign Mathematics');
  await rows(page, []);
  await range(page, 0, 0, 0);
});

for (const [label, invalid] of [
  ['missing subject', attendance('BAD-SUBJECT', 'EXCUSED', { subjectId: 'missing' })],
  ['missing enrollment', attendance('BAD-ENROLLMENT', 'EXCUSED', { enrollmentId: 'missing' })],
  ['different student ID', attendance('BAD-STUDENT', 'EXCUSED', { studentId: 'ST002' })],
  ['different owned course', attendance('BAD-COURSE', 'EXCUSED', { subjectId: 'SB003' })],
] as const) {
  test(`excludes attendance with ${label}`, async ({ page }) => {
    await openSeeded(page, { attendance: [BASE[0], invalid] });
    await rows(page, [BASE_ROWS[0]]);
    await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'PRESENT']);
    await range(page, 1, 1, 1);
  });
}

test('rejects a foreign enrollment paired with an owned subject and vice versa', async ({ page }) => {
  await openSeeded(page, { subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT],
    attendance: [BASE[0], attendance('FOREIGN-ENROLLMENT', 'LATE', { enrollmentId: FOREIGN_ENROLLMENT.id }),
      attendance('FOREIGN-SUBJECT', 'ABSENT', { subjectId: FOREIGN_SUBJECT.id })] });
  await rows(page, [BASE_ROWS[0]]);
});

test('retains correctly linked historical records for completed and cancelled enrollments', async ({ page }) => {
  await openSeeded(page, { attendance: BASE, enrollmentPatches: [
    { id: 'EN001', status: 'COMPLETED' }, { id: 'EN003', status: 'CANCELLED' },
  ] });
  await rows(page, BASE_ROWS);
});

test('current implementation preserves historical records for inactive subjects, courses or students', async ({ page }) => {
  await openSeeded(page, { attendance: BASE, studentPatches: [{ id: 'ST002', status: 'INACTIVE' }],
    subjectPatches: [{ id: 'SB001', status: 'INACTIVE' }], coursePatches: [{ id: 'CR001', status: 'INACTIVE' }] });
  await rows(page, BASE_ROWS);
});

test('uses current student and subject names for existing attendance', async ({ page }) => {
  await openSeeded(page, { attendance: [BASE[0]], studentPatches: [{ id: 'ST001', firstName: 'Updated', lastName: 'Learner' }],
    subjectPatches: [{ id: 'SB001', name: 'Updated Subject' }] });
  await rows(page, [makeRow('Updated Learner', 'Updated Subject', DATE, 'PRESENT')]);
});

test('excludes records from reassigned courses and preserves other owned attendance', async ({ page }) => {
  await openSeeded(page, { attendance: BASE, coursePatches: [{ id: 'CR001', teacherId: 'TCH002' }] });
  await rows(page, [BASE_ROWS[2]]);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'LATE']);
});

test('shows empty state when no courses are assigned even with seeded attendance', async ({ page }) => {
  await openSeeded(page, { attendance: BASE, coursePatches: [{ id: 'CR001', teacherId: 'TCH002' }, { id: 'CR002', teacherId: 'TCH002' }] });
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
});

for (const [label, term, expected] of [
  ['student first name', 'Rahul', [BASE_ROWS[0], BASE_ROWS[2], BASE_ROWS[3], BASE_ROWS[4]]],
  ['student last name', 'PATEL', [BASE_ROWS[1], BASE_ROWS[5]]],
  ['trimmed mixed-case subject name', '  dAtA sTrUcTuReS  ', [BASE_ROWS[0], BASE_ROWS[1], BASE_ROWS[4]]],
  ['subject punctuation', 'react.js', [BASE_ROWS[2]]],
  ['attendance date', '2026-12-04', [BASE_ROWS[4], BASE_ROWS[5]]],
  ['whitespace only', '   ', BASE_ROWS],
] as const) {
  test(`search supports ${label}`, async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await search(page).fill(term);
    await rows(page, [...expected]);
    await range(page, 1, expected.length, expected.length);
  });
}

for (const value of STATUSES) {
  test(`filters ${value} records and restores all rows`, async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    const expected = BASE_ROWS.filter(r => r[3] === value);
    await status(page).selectOption(value);
    await rows(page, expected);
    await range(page, 1, expected.length, expected.length);
    await status(page).selectOption('ALL');
    await rows(page, BASE_ROWS);
  });
}

test('combines subject search and status filters; handles empty intersection and recovery', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('Algorithms');
  await status(page).selectOption('PRESENT');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  await status(page).selectOption('EXCUSED');
  await rows(page, [BASE_ROWS[3]]);
  await search(page).clear();
  await rows(page, [BASE_ROWS[3]]);
  await status(page).selectOption('ALL');
  await rows(page, BASE_ROWS);
});

test('ignores non-summary fields in search and does not display private attendance remarks', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  for (const term of ['Synthetic private note', 'rahul@example.com', 'ROLL001', 'EN001', 'E2E-P1']) {
    await expect(table(page).getByText(term, { exact: false })).toHaveCount(0);
    await search(page).fill(term);
    await rows(page, []);
  }
  await search(page).clear();
  await rows(page, BASE_ROWS);
});

test('traverses 36 valid records across all pages and backwards without invalid records', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  for (let index = 0; index < 4; index++) {
    const start = index * 10;
    await rows(page, ALL_ROWS.slice(start, start + 10));
    await range(page, start + 1, Math.min(start + 10, 36), 36);
    if (index < 3) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await previous(page).click();
  await rows(page, ALL_ROWS.slice(20, 30));
  await range(page, 21, 30, 36);
});

test('supports every rows-per-page value and resets page on size selection', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await expect(size(page).getByRole('option')).toHaveText(['10 rows', '25 rows', '50 rows', '100 rows']);
  await next(page).click();
  await next(page).click();
  await size(page).selectOption('25');
  await rows(page, ALL_ROWS.slice(0, 25));
  await range(page, 1, 25, 36);
  await next(page).click();
  await rows(page, ALL_ROWS.slice(25));
  await range(page, 26, 36, 36);
  for (const limit of ['50','100']) {
    await size(page).selectOption(limit);
    await rows(page, ALL_ROWS);
    await range(page, 1, 36, 36);
    await expect(next(page)).toBeDisabled();
  }
  await size(page).selectOption('10');
  await rows(page, ALL_ROWS.slice(0,10));
});

test('resets page when changing subject search and clearing it', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await search(page).fill('Data Structures');
  const filtered = ALL_ROWS.filter(r => r[1] === DS);
  await rows(page, filtered.slice(0, 10));
  await range(page, 1, 10, filtered.length);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, filtered.slice(10, 20));
  await search(page).clear();
  await rows(page, ALL_ROWS.slice(0, 10));
});

test('resets page when changing status even if filtered records span multiple pages', async ({ page }) => {
  const additional = ['2026-12-05', '2026-12-06'].map((date, i) =>
    attendance('E2E-STATUS-' + i, 'PRESENT', {
      studentId: 'ST002', enrollmentId: 'EN003', subjectId: 'SB002', date,
    }));
  await openSeeded(page, { attendance: [...MANY_FIXTURE.attendance, ...additional] });
  await next(page).click();
  await status(page).selectOption('PRESENT');
  const filtered = [...ALL_ROWS.filter(r => r[3] === 'PRESENT'),
    ...additional.map(r => makeRow(PRIYA, ALGO, r.date, 'PRESENT'))];
  await rows(page, filtered.slice(0,10));
  await range(page, 1, 10, filtered.length);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, filtered.slice(10));
  await status(page).selectOption('ALL');
  await rows(page, ALL_ROWS.slice(0,10));
});

test('is read-only and filters without mutating attendance records', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const snapshot = () => page.evaluate(async () => {
    const path = '/src/mocks/attendance.repository.ts';
    const { attendanceRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(attendanceRepository.records);
  });
  const before = await snapshot();
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('combobox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /save attendance|mark all|load students|edit attendance|delete attendance/i })).toHaveCount(0);
  await status(page).selectOption('LATE');
  await rows(page, [BASE_ROWS[2]]);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await openAttendance(page);
  await rows(page, BASE_ROWS);
  expect(await snapshot()).toEqual(before);
});

test('returns detached attendance summaries without remarks or internal enrollment/student IDs', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const data = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const first = await teacherPortalService.getResources('attendance');
    first[0].status = 'ABSENT';
    first.pop();
    return teacherPortalService.getResources('attendance');
  });
  expect(data).toEqual(BASE_ROWS.map(([name, course, description, status], i) => ({
    id: BASE[i].id, name, course, description, status,
  })));
  await rows(page, BASE_ROWS);
});

test('teacher cannot directly invoke the admin-only mock attendance write function', async ({ teacherPage: page }) => {
  const result = await page.evaluate(async () => {
    const path = '/src/features/attendance/services/attendance.service.ts';
    const repositoryPath = '/src/mocks/attendance.repository.ts';
    const { attendanceService } = await import(/* @vite-ignore */ path);
    const { attendanceRepository } = await import(/* @vite-ignore */ repositoryPath);
    const before = structuredClone(attendanceRepository.records);
    let rejection = null;
    try {
      await attendanceService.saveBulkAttendance({ courseId: 'CR001', subjectId: 'SB001', date: '2026-12-01',
        records: [{ studentId: 'ST001', status: 'PRESENT', remarks: 'Synthetic forbidden write' }] });
    } catch (e) {
      const error = e as { code: string; statusCode: number };
      rejection = { code: error.code, statusCode: error.statusCode };
    }
    return { before, after: attendanceRepository.records, rejection };
  });
  expect(result.rejection).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
  expect(result.after).toEqual(result.before);
  await openAttendance(page);
  await rows(page, []);
});

async function openAdminSession(page: Page, day = DATE) {
  await navigateTo(page, 'ADMIN', 'Attendance');
  await expect(heading(page, 'Attendance Management')).toBeVisible();
  await page.getByLabel('Course', { exact: true }).selectOption('CR001');
  await page.getByLabel('Subject', { exact: true }).selectOption('SB001');
  await page.getByLabel('Attendance Date', { exact: true }).fill(day);
  await button(page, 'Load Students').click();
  await expect(page.getByRole('table', { name: 'Daily attendance', exact: true })).toBeVisible();
}
async function markAndSave(page: Page, updates: Array<[string, AttendanceStatus]>) {
  for (const [student, value] of updates) {
    await page.getByLabel(`Attendance for ${student}`, { exact: true }).selectOption(value);
  }
  await button(page, 'Save Attendance').click();
  for (const [student] of updates) {
    await expect(page.getByRole('table', { name: 'Daily attendance' }).getByRole('row')
      .filter({ has: page.getByText(student, { exact: true }) }).getByRole('cell', { name: 'Saved', exact: true })).toBeVisible();
  }
  await expect(button(page, 'Save Attendance')).toBeDisabled();
}

test('shows actual admin-marked attendance and matching dashboard attendance rate after role switch', async ({ adminPage: page }) => {
  await openAdminSession(page);
  await markAndSave(page, [[RAHUL, 'PRESENT'], [PRIYA, 'ABSENT']]);
  await logout(page);
  await signIn(page, 'TEACHER');
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
  await expect(page.getByText('Attendance Rate', { exact: true }).locator('..').locator('xpath=following-sibling::p[1]')).toHaveText('50%');
  await openAttendance(page);
  // Admin daily roster is alphabetical (Priya, then Rahul).
  await expect(table(page).getByRole('row').filter({ has: page.getByRole('cell', { name: RAHUL, exact: true }) }).getByRole('cell'))
    .toHaveText([RAHUL, DS, DATE, 'PRESENT']);
  await expect(table(page).getByRole('row').filter({ has: page.getByRole('cell', { name: PRIYA, exact: true }) }).getByRole('cell'))
    .toHaveText([PRIYA, DS, DATE, 'ABSENT']);
  await range(page, 1, 2, 2);
});

test('reflects actual admin correction without duplicating the existing teacher attendance row', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, { attendance: [BASE[0]] });
  await signIn(page, 'ADMIN');
  await openAdminSession(page);
  await expect(page.getByLabel(`Attendance for ${RAHUL}`, { exact: true })).toHaveValue('PRESENT');
  await markAndSave(page, [[RAHUL, 'EXCUSED']]);
  await logout(page);
  await signIn(page, 'TEACHER');
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
  await expect(page.getByText('Attendance Rate', { exact: true }).locator('..').locator('xpath=following-sibling::p[1]')).toHaveText('N/A');
  await openAttendance(page);
  await rows(page, [makeRow(RAHUL, DS, DATE, 'EXCUSED')]);
  await range(page, 1, 1, 1);
});

test('shows initial loading state until attendance data resolves', async ({ teacherPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'attendance') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseAttendanceE2E: () => {
      teacherPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'TEACHER', 'Attendance');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseAttendanceE2E?: () => void }).__releaseAttendanceE2E?.());
  await ready(page);
  await rows(page, BASE_ROWS);
});

test('shows an initial service error and recovers via Try Again', async ({ teacherPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'attendance') throw new Error('Synthetic attendance service failure');
      return original(resource);
    };
    Object.assign(window, { __restoreAttendanceE2E: () => { teacherPortalService.getResources = original; } });
  });
  await navigateTo(page, 'TEACHER', 'Attendance');
  await expect(errorState(page)).toContainText('Synthetic attendance service failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreAttendanceE2E?: () => void }).__restoreAttendanceE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again' }).click();
  await ready(page);
  await rows(page, BASE_ROWS);
});

test('supports navigation and search on a 390px mobile viewport without document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await search(page).fill('Data Structures');
  await rows(page, [BASE_ROWS[0], BASE_ROWS[1], BASE_ROWS[4]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    try { await teacherPortalService.getResources('attendance'); return null; }
    catch (e) {
      const error = e as { code: string; statusCode: number };
      return { code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}

for (const state of ['INACTIVE', 'MISSING'] as const) {
  test(`denies attendance data for a linked teacher profile that is ${state.toLowerCase()}`, async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { teacherState: state });
    await signIn(page, 'TEACHER');
    await navigateTo(page, 'TEACHER', 'Attendance');
    await expect(errorState(page)).toContainText('No active teacher profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}

test('redirects anonymous route access and rejects direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.TEACHER.ATTENDANCE);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});

test('denies ADMIN access to the teacher attendance route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.ATTENDANCE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});

test('denies STUDENT access to the teacher attendance route and mock service', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.ATTENDANCE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
