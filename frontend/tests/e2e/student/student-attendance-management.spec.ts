import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Attendance, AttendanceStatus } from '../../../src/features/attendance/types/attendance.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { StudentResource, StudentResourceRow } from '../../../src/features/student-portal/types/student-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const DATE = '2026-12-01';
const DS = 'Data Structures';
const ALGO = 'Algorithms';
const REACT = 'React.js';
const NODE = 'Node.js';
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'My Attendance', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search records', exact: true });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter status', exact: true });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => button(page, 'Next page');
const previous = (page: Page) => button(page, 'Previous page');
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load attendance' });
const metric = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
type Row = [string, string, string, AttendanceStatus];
const makeRow = (name: string, date: string, state: AttendanceStatus): Row =>
  [name, date, 'Attendance record', state];

async function ready(page: Page) {
  await expectPath(page, ROUTES.STUDENT.ATTENDANCE);
  await expect(heading(page, 'My Attendance')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openAttendance(page: Page) {
  await navigateTo(page, 'STUDENT', 'My Attendance');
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
    return studentPortalService.getResources('attendance');
  });
}
interface Fixture {
  coursePatches?: (Partial<Course> & Pick<Course, 'id'>)[];
  subjectPatches?: (Partial<Subject> & Pick<Subject, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  subjects?: Subject[];
  enrollments?: Enrollment[];
  attendance?: Attendance[];
  removeSubjects?: string[];
  removeEnrollments?: string[];
  studentState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  // Seed only isolated, synthetic repositories in the browser's SPA.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const attendancePath = '/src/mocks/attendance.repository.ts';
    const studentPath = '/src/mocks/student.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { attendanceRepository } = await import(/* @vite-ignore */ attendancePath);
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    const patch = <T extends { id: string }>(items: T[], patches: (Partial<T> & Pick<T, 'id'>)[]) => {
      for (const update of patches) {
        const item = items.find(entry => entry.id === update.id);
        if (!item) throw new Error('Missing fixture: ' + update.id);
        Object.assign(item, update);
      }
    };
    patch<Course>(academicRepository.courses, input.coursePatches ?? []);
    patch<Subject>(academicRepository.subjects, input.subjectPatches ?? []);
    patch<Enrollment>(enrollmentRepository.enrollments, input.enrollmentPatches ?? []);
    academicRepository.subjects.push(...(input.subjects ?? []));
    enrollmentRepository.enrollments.push(...(input.enrollments ?? []));
    attendanceRepository.records.push(...(input.attendance ?? []));
    academicRepository.subjects = academicRepository.subjects.filter((s: Subject) => !input.removeSubjects?.includes(s.id));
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
  await openAttendance(page);
}
function attendance(id: string, state: AttendanceStatus, overrides: Partial<Attendance> = {}): Attendance {
  return {
    id, studentId: 'ST001', enrollmentId: 'EN001', subjectId: 'SB001',
    date: DATE, status: state, remarks: 'Synthetic private attendance remark',
    createdAt: STAMP, updatedAt: STAMP, ...overrides,
  };
}
const BASE = [
  attendance('E2E-P1', 'PRESENT'),
  attendance('E2E-A1', 'ABSENT', { subjectId: 'SB002' }),
  attendance('E2E-L1', 'LATE', { enrollmentId: 'EN002', subjectId: 'SB003', date: '2026-12-02' }),
  attendance('E2E-X1', 'EXCUSED', { date: '2026-12-03' }),
  attendance('E2E-P2', 'PRESENT', { date: '2026-12-04' }),
  attendance('E2E-A2', 'ABSENT', { enrollmentId: 'EN002', subjectId: 'SB004', date: '2026-12-05' }),
  attendance('E2E-P3', 'PRESENT', { enrollmentId: 'EN002', subjectId: 'SB003', date: '2026-12-05' }),
  attendance('E2E-X2', 'EXCUSED', { subjectId: 'SB002', date: '2026-12-06' }),
];
const BASE_ROWS = [
  makeRow(DS, DATE, 'PRESENT'),
  makeRow(ALGO, DATE, 'ABSENT'),
  makeRow(REACT, '2026-12-02', 'LATE'),
  makeRow(DS, '2026-12-03', 'EXCUSED'),
  makeRow(DS, '2026-12-04', 'PRESENT'),
  makeRow(NODE, '2026-12-05', 'ABSENT'),
  makeRow(REACT, '2026-12-05', 'PRESENT'),
  makeRow(ALGO, '2026-12-06', 'EXCUSED'),
];
const BASE_FIXTURE = { attendance: BASE };
const FOREIGN_SUBJECT: Subject = { id: 'MATH-SB', name: 'Applied Mathematics', code: 'E2E-MATH',
  courseId: 'CR003', credits: 3, status: 'ACTIVE', description: '', createdAt: STAMP, updatedAt: STAMP };
const FOREIGN_ENROLLMENT: Enrollment = { id: 'MATH-EN', studentId: 'ST002', courseId: 'CR003',
  enrollmentDate: DATE, status: 'ACTIVE', notes: '', createdAt: STAMP, updatedAt: STAMP };
const MANY = Array.from({ length: 28 }, (_, i) => attendance('E2E-EXTRA-' + i,
  i % 2 === 0 ? 'PRESENT' : (['ABSENT', 'LATE', 'EXCUSED'] as const)[Math.floor(i / 2) % 3], {
    subjectId: i % 2 === 0 ? 'SB001' : 'SB002',
    date: '2026-12-' + String(7 + Math.floor(i / 2)).padStart(2, '0'),
  }));
const MANY_ROWS = [...BASE_ROWS, ...MANY.map(r => makeRow(r.subjectId === 'SB001' ? DS : ALGO, r.date, r.status))];
const MANY_FIXTURE = { attendance: [...BASE, ...MANY, attendance('OTHER-EXTRA', 'LATE', { studentId: 'ST002', enrollmentId: 'EN003', date: '2026-12-20' })] };
async function assertDashboardRate(page: Page, percentage: string) {
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await expect(metric(page, 'Attendance')).toHaveText(percentage);
}

test('renders empty My Attendance with correct table, controls and zero pagination', async ({ studentPage: page }) => {
  await openAttendance(page);
  await expect(page.getByText('View your personal attendance records.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Subject', 'Description', 'Details', 'Status']);
  await expect(search(page)).toHaveAttribute('placeholder', 'Search attendance...');
  await expect(search(page)).toHaveValue('');
  await expect(status(page)).toHaveValue('ALL');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(size(page)).toHaveValue('10');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  await assertDashboardRate(page, 'N/A');
});
test('shows all four attendance statuses, dates, current subject names and details for the student', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await range(page, 1, 8, 8);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'PRESENT', 'ABSENT', 'LATE', 'EXCUSED']);
  expect((await resourceRows(page)).map(r => r.id)).toEqual(BASE.map(r => r.id));
});
test('preserves multiple records per subject, and different subjects on the same attendance date', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill(DS);
  await rows(page, [BASE_ROWS[0], BASE_ROWS[3], BASE_ROWS[4]]);
  await search(page).fill(DATE);
  await rows(page, [BASE_ROWS[0], BASE_ROWS[1]]);
  await search(page).clear();
  await rows(page, BASE_ROWS);
});
test('excludes another student’s records for the same subject and date, including their status options', async ({ page }) => {
  await openSeeded(page, { attendance: [BASE[0], attendance('OTHER-DS', 'ABSENT', { studentId: 'ST002', enrollmentId: 'EN003' })] });
  await rows(page, [BASE_ROWS[0]]);
  await range(page, 1, 1, 1);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'PRESENT']);
  await assertDashboardRate(page, '100%');
});
test('excludes another student’s attendance from an unowned course even when search matches', async ({ page }) => {
  await openSeeded(page, { subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT],
    attendance: [BASE[0], attendance('FOREIGN', 'ABSENT', { studentId: 'ST002', enrollmentId: FOREIGN_ENROLLMENT.id, subjectId: FOREIGN_SUBJECT.id })] });
  await rows(page, [BASE_ROWS[0]]);
  await search(page).fill('Applied Mathematics');
  await rows(page, []);
});
test('includes a valid newly enrolled course and subject regardless of its teacher', async ({ page }) => {
  await openSeeded(page, { subjects: [FOREIGN_SUBJECT], enrollments: [{ ...FOREIGN_ENROLLMENT, studentId: 'ST001' }],
    attendance: [BASE[0], attendance('OWN-MATH', 'LATE', { enrollmentId: FOREIGN_ENROLLMENT.id, subjectId: FOREIGN_SUBJECT.id })] });
  await rows(page, [BASE_ROWS[0], makeRow('Applied Mathematics', DATE, 'LATE')]);
  await range(page, 1, 2, 2);
});
for (const [label, invalid] of [
  ['record with a different student ID', attendance('WRONG-STUDENT', 'ABSENT', { studentId: 'ST002' })],
  ['record linked to another student’s enrollment', attendance('WRONG-OWNER', 'ABSENT', { enrollmentId: 'EN003' })],
  ['missing enrollment', attendance('NO-ENROLLMENT', 'ABSENT', { enrollmentId: 'missing' })],
  ['missing subject', attendance('NO-SUBJECT', 'ABSENT', { subjectId: 'missing' })],
  ['subject in a mismatched course', attendance('WRONG-COURSE', 'ABSENT', { subjectId: 'SB003' })],
] as const) {
  test('excludes ' + label + ' from attendance rows and dashboard', async ({ page }) => {
    await openSeeded(page, { attendance: [BASE[0], invalid] });
    await rows(page, [BASE_ROWS[0]]);
    await range(page, 1, 1, 1);
    await assertDashboardRate(page, '100%');
  });
}
for (const state of ['COMPLETED', 'CANCELLED'] as const) {
  test('retains historical attendance for a ' + state + ' enrollment', async ({ page }) => {
    await openSeeded(page, { attendance: BASE, enrollmentPatches: [{ id: 'EN001', status: state }] });
    await rows(page, BASE_ROWS);
    await assertDashboardRate(page, '66.67%');
    await expect(metric(page, 'Enrolled Courses')).toHaveText('1');
  });
}
test('retains historical attendance when the course and subject catalog become inactive', async ({ page }) => {
  await openSeeded(page, { attendance: BASE, coursePatches: [{ id: 'CR001', status: 'INACTIVE' }],
    subjectPatches: [{ id: 'SB001', status: 'INACTIVE' }] });
  await rows(page, BASE_ROWS);
  await assertDashboardRate(page, '66.67%');
});
test('displays a renamed subject’s current name without changing attendance date or status', async ({ page }) => {
  await openSeeded(page, { attendance: [BASE[0]], subjectPatches: [{ id: 'SB001', name: 'Updated Data Structures' }] });
  await rows(page, [makeRow('Updated Data Structures', DATE, 'PRESENT')]);
  await search(page).fill('Updated');
  await rows(page, [makeRow('Updated Data Structures', DATE, 'PRESENT')]);
});
test('removes attendance when the linked subject no longer exists or changes course', async ({ page }) => {
  await openSeeded(page, { attendance: BASE, removeSubjects: ['SB001'],
    subjectPatches: [{ id: 'SB002', courseId: 'CR002' }] });
  await rows(page, [BASE_ROWS[2], BASE_ROWS[5], BASE_ROWS[6]]);
});
test('shows no records when all owned enrollments are missing despite attendance in the repository', async ({ page }) => {
  await openSeeded(page, { attendance: BASE, removeEnrollments: ['EN001', 'EN002'] });
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await assertDashboardRate(page, 'N/A');
});

for (const [label, term, indices] of [
  ['partial subject', 'data struc', [0, 3, 4]],
  ['mixed casing and outer whitespace', '  rEaCT.JS  ', [2, 6]],
  ['exact date', DATE, [0, 1]],
  ['partial date', '12-05', [5, 6]],
  ['visible details', 'attendance record', [0, 1, 2, 3, 4, 5, 6, 7]],
  ['combined visible fields', 'algorithms 2026-12-06', [7]],
  ['whitespace only', '   ', [0, 1, 2, 3, 4, 5, 6, 7]],
] as const) {
  test('search supports ' + label, async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await search(page).fill(term);
    await rows(page, indices.map(i => BASE_ROWS[i]));
    await range(page, 1, indices.length, indices.length);
  });
}
test('shows zero results for a no-match search and restores all rows when cleared', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('No subject like this');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  await search(page).clear();
  await rows(page, BASE_ROWS);
  await range(page, 1, 8, 8);
});
test('does not display or search remarks, student names, roll numbers, internal IDs or status text', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  for (const term of ['Synthetic private attendance remark', RAHUL, PRIYA, 'ROLL001', 'E2E-P1', 'EN001', 'SB001', 'PRESENT']) {
    await expect(table(page).getByText(term, { exact: true })).toHaveCount(term === 'PRESENT' ? 3 : 0);
    await search(page).fill(term);
    await rows(page, []);
    await search(page).clear();
  }
  await rows(page, BASE_ROWS);
});
for (const state of ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const) {
  test('filters ' + state + ' and restores all statuses', async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await status(page).selectOption(state);
    const filtered = BASE_ROWS.filter(r => r[3] === state);
    await rows(page, filtered);
    await range(page, 1, filtered.length, filtered.length);
    await status(page).selectOption('ALL');
    await rows(page, BASE_ROWS);
  });
}
test('combines subject search and status filters with AND semantics including empty recovery', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill(REACT);
  await status(page).selectOption('ABSENT');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await status(page).selectOption('LATE');
  await rows(page, [BASE_ROWS[2]]);
  await search(page).clear();
  await rows(page, [BASE_ROWS[2]]);
  await status(page).selectOption('ALL');
  await rows(page, BASE_ROWS);
});

test('traverses all 36 owned attendance rows exactly once and navigates backward', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  for (let start = 0; start < 36; start += 10) {
    await rows(page, MANY_ROWS.slice(start, start + 10));
    await range(page, start + 1, Math.min(start + 10, 36), 36);
    if (start + 10 < 36) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeEnabled();
  await previous(page).click();
  await rows(page, MANY_ROWS.slice(20, 30));
  await range(page, 21, 30, 36);
});
test('supports every page size and resets to page one when changed', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await expect(size(page).getByRole('option')).toHaveText(['10 rows', '25 rows', '50 rows', '100 rows']);
  await next(page).click();
  await next(page).click();
  await size(page).selectOption('25');
  await rows(page, MANY_ROWS.slice(0, 25));
  await range(page, 1, 25, 36);
  await next(page).click();
  await rows(page, MANY_ROWS.slice(25));
  await range(page, 26, 36, 36);
  for (const limit of ['50', '100', '10']) {
    await size(page).selectOption(limit);
    await rows(page, MANY_ROWS.slice(0, Number(limit)));
    await range(page, 1, Math.min(Number(limit), 36), 36);
  }
});
test('resets page one on search when filtered subject still spans multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await search(page).fill(DS);
  const filtered = MANY_ROWS.filter(r => r[0] === DS);
  expect(filtered).toHaveLength(17);
  await rows(page, filtered.slice(0, 10));
  await range(page, 1, 10, 17);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, filtered.slice(10));
  await range(page, 11, 17, 17);
  await search(page).clear();
  await rows(page, MANY_ROWS.slice(0, 10));
});
test('resets page one on status filter when filtered records still span multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await status(page).selectOption('PRESENT');
  const filtered = MANY_ROWS.filter(r => r[3] === 'PRESENT');
  expect(filtered).toHaveLength(17);
  await rows(page, filtered.slice(0, 10));
  await range(page, 1, 10, 17);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, filtered.slice(10));
  await range(page, 11, 17, 17);
  await status(page).selectOption('ALL');
  await rows(page, MANY_ROWS.slice(0, 10));
});
test('dashboard uses all owned attendance, not just currently filtered rows', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await status(page).selectOption('EXCUSED');
  await rows(page, [BASE_ROWS[3], BASE_ROWS[7]]);
  await assertDashboardRate(page, '66.67%');
  await openAttendance(page);
  await rows(page, BASE_ROWS);
});
async function snapshot(page: Page): Promise<Attendance[]> {
  return page.evaluate(async () => {
    const path = '/src/mocks/attendance.repository.ts';
    const { attendanceRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(attendanceRepository.records);
  });
}
test('is read-only and filtering does not mutate the attendance repository', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /mark attendance|save attendance|edit attendance|delete attendance|view report/i })).toHaveCount(0);
  await search(page).fill(DS);
  await status(page).selectOption('PRESENT');
  await rows(page, [BASE_ROWS[0], BASE_ROWS[4]]);
  await assertDashboardRate(page, '66.67%');
  await openAttendance(page);
  await rows(page, BASE_ROWS);
  expect(await snapshot(page)).toEqual(before);
});
test('returns detached summary objects without full mutable attendance records', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  const data = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const first: StudentResourceRow[] = await studentPortalService.getResources('attendance');
    first[0].name = 'Mutated copy';
    first[0].status = 'ABSENT';
    first.pop();
    return studentPortalService.getResources('attendance');
  });
  expect(data).toEqual(BASE_ROWS.map((r, i) => ({
    id: BASE[i].id, name: r[0], description: r[1], details: r[2], status: r[3],
  })));
  expect(await snapshot(page)).toEqual(before);
  await rows(page, BASE_ROWS);
});
test('rejects direct student calls to admin attendance roster, reports and bulk save', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  const errors = await page.evaluate(async () => {
    const path = '/src/features/attendance/services/attendance.service.ts';
    const { attendanceService } = await import(/* @vite-ignore */ path);
    const data = { courseId: 'CR001', subjectId: 'SB001', date: '2026-12-01' };
    const errors = [];
    for (const operation of [
      () => attendanceService.getOptions(), () => attendanceService.getAttendance(data),
      () => attendanceService.getStudentReport('ST002', 'SB001'),
      () => attendanceService.saveBulkAttendance({ ...data, records: [{ studentId: 'ST001', status: 'ABSENT', remarks: '' }] }),
    ]) {
      try { await operation(); errors.push(null); }
      catch (e) { const error = e as { code: string; statusCode: number }; errors.push({ code: error.code, statusCode: error.statusCode }); }
    }
    return errors;
  });
  expect(errors).toEqual(Array(4).fill({ code: 'FORBIDDEN', statusCode: 403 }));
  expect(await snapshot(page)).toEqual(before);
  await rows(page, BASE_ROWS);
});

async function openAdminSession(page: Page, course = 'CR001', subject = 'SB001', day = DATE) {
  await navigateTo(page, 'ADMIN', 'Attendance');
  await expect(heading(page, 'Attendance Management')).toBeVisible();
  await page.getByLabel('Course', { exact: true }).selectOption(course);
  await page.getByLabel('Subject', { exact: true }).selectOption(subject);
  await page.getByLabel('Attendance Date', { exact: true }).fill(day);
  await button(page, 'Load Students').click();
  await expect(page.getByRole('table', { name: 'Daily attendance', exact: true })).toBeVisible();
}
async function markAndSave(page: Page, updates: Array<[string, AttendanceStatus]>) {
  for (const [student, value] of updates) {
    await page.getByLabel('Attendance for ' + student, { exact: true }).selectOption(value);
    await page.getByLabel('Remarks for ' + student, { exact: true }).fill('Synthetic admin private remark');
  }
  await button(page, 'Save Attendance').click();
  for (const [student] of updates) {
    await expect(page.getByRole('table', { name: 'Daily attendance', exact: true }).getByRole('row')
      .filter({ has: page.getByText(student, { exact: true }) }).getByRole('cell', { name: 'Saved', exact: true })).toBeVisible();
  }
  await expect(button(page, 'Save Attendance')).toBeDisabled();
}
async function studentAfterAdmin(page: Page, rate: string) {
  await switchRole(page, 'STUDENT');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await expect(metric(page, 'Attendance')).toHaveText(rate);
  await openAttendance(page);
}

test('reflects actual administrator attendance marking and excludes the classmate’s absence', async ({ studentPage: page }) => {
  await openAttendance(page);
  await rows(page, []);
  await switchRole(page, 'ADMIN');
  await openAdminSession(page);
  await markAndSave(page, [[RAHUL, 'PRESENT'], [PRIYA, 'ABSENT']]);
  await studentAfterAdmin(page, '100%');
  await rows(page, [BASE_ROWS[0]]);
  await range(page, 1, 1, 1);
  await search(page).fill('Synthetic admin private remark');
  await rows(page, []);
});
test('does not show attendance when only a different student is marked by admin', async ({ adminPage: page }) => {
  await openAdminSession(page);
  await markAndSave(page, [[PRIYA, 'PRESENT']]);
  await studentAfterAdmin(page, 'N/A');
  await rows(page, []);
});
for (const [state, rate] of [['ABSENT', '0%'], ['LATE', '100%'], ['EXCUSED', 'N/A']] as const) {
  test('reflects actual admin correction to ' + state + ' without duplicate records and updates dashboard', async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { attendance: [BASE[0]] });
    await signIn(page, 'ADMIN');
    await openAdminSession(page);
    await expect(page.getByLabel('Attendance for ' + RAHUL, { exact: true })).toHaveValue('PRESENT');
    await markAndSave(page, [[RAHUL, state]]);
    await studentAfterAdmin(page, rate);
    await rows(page, [makeRow(DS, DATE, state)]);
    await range(page, 1, 1, 1);
    expect((await snapshot(page)).map(r => r.id)).toEqual([BASE[0].id]);
  });
}
test('shows actual attendance saved for a second enrolled course and recalculates the combined rate', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, { attendance: [BASE[0]] });
  await signIn(page, 'ADMIN');
  await openAdminSession(page, 'CR002', 'SB003', '2026-12-02');
  await markAndSave(page, [[RAHUL, 'ABSENT']]);
  await studentAfterAdmin(page, '50%');
  await rows(page, [BASE_ROWS[0], makeRow(REACT, '2026-12-02', 'ABSENT')]);
});
test('does not publish an unsaved admin draft after reset', async ({ adminPage: page }) => {
  await openAdminSession(page);
  await page.getByLabel('Attendance for ' + RAHUL, { exact: true }).selectOption('LATE');
  await expect(button(page, 'Save Attendance')).toBeEnabled();
  await button(page, 'Reset Changes').click();
  await expect(button(page, 'Save Attendance')).toBeDisabled();
  await studentAfterAdmin(page, 'N/A');
  await rows(page, []);
  expect(await snapshot(page)).toEqual([]);
});

test('shows loader while initial attendance query is pending and renders rows after release', async ({ studentPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getResources.bind(studentPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    studentPortalService.getResources = async (resource: StudentResource) => {
      if (resource === 'attendance') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseStudentAttendanceE2E: () => {
      studentPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'STUDENT', 'My Attendance');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentAttendanceE2E?: () => void }).__releaseStudentAttendanceE2E?.());
  await ready(page);
  await rows(page, BASE_ROWS);
});
test('shows initial service failure and recovers through Try Again', async ({ studentPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getResources.bind(studentPortalService);
    studentPortalService.getResources = async (resource: StudentResource) => {
      if (resource === 'attendance') throw new Error('Synthetic student attendance failure');
      return original(resource);
    };
    Object.assign(window, { __restoreStudentAttendanceE2E: () => { studentPortalService.getResources = original; } });
  });
  await navigateTo(page, 'STUDENT', 'My Attendance');
  await expect(errorState(page)).toContainText('Synthetic student attendance failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreStudentAttendanceE2E?: () => void }).__restoreStudentAttendanceE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again', exact: true }).click();
  await ready(page);
  await rows(page, BASE_ROWS);
});
test('supports mobile navigation, search and filtering in a 390px viewport without document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await search(page).fill(REACT);
  await status(page).selectOption('LATE');
  await rows(page, [BASE_ROWS[2]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    try { await studentPortalService.getResources('attendance'); return null; }
    catch (e) { const error = e as { code: string; statusCode: number }; return { code: error.code, statusCode: error.statusCode }; }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}
for (const state of ['INACTIVE', 'MISSING'] as const) {
  test('denies attendance data for a linked student profile that is ' + state.toLowerCase(), async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { studentState: state });
    await signIn(page, 'STUDENT');
    await navigateTo(page, 'STUDENT', 'My Attendance');
    await expect(errorState(page)).toContainText('No active student profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}
test('redirects anonymous route access and rejects direct mock-service calls', async ({ page }) => {
  await page.goto(ROUTES.STUDENT.ATTENDANCE);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});
test('denies ADMIN access to student attendance route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.ATTENDANCE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
test('denies TEACHER access to student attendance route and mock service', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.ATTENDANCE);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
