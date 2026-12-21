import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Exam, ExamInput, ExamStatus } from '../../../src/features/exams/types/exam.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { StudentResource, StudentResourceRow } from '../../../src/features/student-portal/types/student-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const DAY = '2026-12-18';
const BEFORE = new Date('2026-12-17T00:00:00Z');
const DURING = new Date('2026-12-18T05:00:00Z');
const END = new Date('2026-12-18T06:30:00Z');
const DS = 'Data Structures';
const ALGO = 'Algorithms';
const REACT = 'React.js';
const NODE = 'Node.js';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'My Examinations', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search records', exact: true });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter status', exact: true });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => button(page, 'Next page');
const previous = (page: Page) => button(page, 'Previous page');
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load exams' });
const metric = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
type Row = [string, string, string, ExamStatus];
const makeRow = (name: string, subject: string, date: string, time: string, state: ExamStatus): Row =>
  [name, subject, date + ' · ' + time + ' IST', state];

async function ready(page: Page) {
  await expectPath(page, ROUTES.STUDENT.EXAMS);
  await expect(heading(page, 'My Examinations')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openExams(page: Page) {
  await navigateTo(page, 'STUDENT', 'My Exams');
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
    return studentPortalService.getResources('exams');
  });
}
interface Fixture {
  coursePatches?: (Partial<Course> & Pick<Course, 'id'>)[];
  subjectPatches?: (Partial<Subject> & Pick<Subject, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  subjects?: Subject[];
  enrollments?: Enrollment[];
  exams?: Exam[];
  removeSubjects?: string[];
  removeEnrollments?: string[];
  studentState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  // Seed only isolated, synthetic repositories in the browser's SPA.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const examPath = '/src/mocks/exam.repository.ts';
    const studentPath = '/src/mocks/student.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { examRepository } = await import(/* @vite-ignore */ examPath);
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
    examRepository.exams.push(...(input.exams ?? []));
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
  await openExams(page);
}
const DEFAULT: ExamInput = {
  name: 'Synthetic Exam', courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM',
  examDate: DAY, startTime: '10:00', duration: 120, totalMarks: 100, passingMarks: 40,
  description: 'Synthetic private exam description',
};
function exam(id: string, state: ExamStatus, overrides: Partial<Exam> = {}): Exam {
  return { ...DEFAULT, id, name: id, status: state, createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const ELIGIBLE = [
  exam('E2E-SCHEDULED', 'SCHEDULED', { name: 'Data Structures Midterm' }),
  exam('E2E-ONGOING', 'ONGOING', { name: 'React Practical', courseId: 'CR002', subjectId: 'SB003', type: 'PRACTICAL', startTime: '14:00' }),
  exam('E2E-COMPLETE', 'COMPLETED', { name: 'Algorithms Final', subjectId: 'SB002', type: 'FINAL', examDate: '2026-12-15', startTime: '09:00' }),
  exam('E2E-UNIT', 'SCHEDULED', { name: 'Node Unit Test', courseId: 'CR002', subjectId: 'SB004', type: 'UNIT_TEST', examDate: '2026-12-20', startTime: '16:30' }),
  exam('E2E-SCHEDULED2', 'SCHEDULED', { name: 'React Midterm', courseId: 'CR002', subjectId: 'SB003', examDate: '2026-12-21' }),
  exam('E2E-COMPLETE2', 'COMPLETED', { name: 'Data Structures Final', type: 'FINAL', examDate: '2026-12-12', startTime: '11:30' }),
];
const CANCELLED = exam('E2E-CANCELLED', 'CANCELLED', { name: 'Cancelled Node Retake', courseId: 'CR002', subjectId: 'SB004' });
const BASE_ROWS = [
  makeRow('Data Structures Midterm', DS, DAY, '10:00', 'SCHEDULED'),
  makeRow('React Practical', REACT, DAY, '14:00', 'ONGOING'),
  makeRow('Algorithms Final', ALGO, '2026-12-15', '09:00', 'COMPLETED'),
  makeRow('Node Unit Test', NODE, '2026-12-20', '16:30', 'SCHEDULED'),
  makeRow('React Midterm', REACT, '2026-12-21', '10:00', 'SCHEDULED'),
  makeRow('Data Structures Final', DS, '2026-12-12', '11:30', 'COMPLETED'),
];
const BASE_FIXTURE = { exams: [...ELIGIBLE, CANCELLED] };
const FOREIGN_SUBJECT: Subject = { id: 'MATH-SB', name: 'Applied Mathematics', code: 'E2E-MATH',
  courseId: 'CR003', credits: 3, status: 'ACTIVE', description: '', createdAt: STAMP, updatedAt: STAMP };
const FOREIGN_ENROLLMENT: Enrollment = { id: 'MATH-EN', studentId: 'ST002', courseId: 'CR003',
  enrollmentDate: '2026-12-01', status: 'ACTIVE', notes: '', createdAt: STAMP, updatedAt: STAMP };
const FOREIGN_EXAM = exam('E2E-FOREIGN', 'SCHEDULED', { name: 'Foreign Mathematics Exam', courseId: 'CR003', subjectId: FOREIGN_SUBJECT.id });
const MANY = Array.from({ length: 30 }, (_, i) => exam('E2E-EXTRA-' + i, i < 21 ? 'SCHEDULED' : i % 2 === 0 ? 'ONGOING' : 'COMPLETED', {
  name: (i < 22 ? 'Foundation ' : 'Advanced ') + 'Exam ' + String(i + 1).padStart(2, '0'),
  examDate: '2027-01-' + String(i + 1).padStart(2, '0'),
  courseId: i % 2 === 0 ? 'CR001' : 'CR002', subjectId: i % 2 === 0 ? 'SB001' : 'SB003',
}));
const MANY_ROWS = [...BASE_ROWS, ...MANY.map(e => makeRow(e.name, e.subjectId === 'SB001' ? DS : REACT, e.examDate, e.startTime, e.status))];
const MANY_FIXTURE = { subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT],
  exams: [...BASE_FIXTURE.exams, ...MANY, { ...FOREIGN_EXAM, name: 'Foundation Foreign' }, exam('HIDDEN-CANCELLED', 'CANCELLED', { name: 'Foundation Cancelled' })] };
const schedule = (page: Page) => heading(page, 'Scheduled Examinations').locator('../..');
async function dashboardSchedule(page: Page, names: string[]) {
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await expect(metric(page, 'Scheduled Exams')).toHaveText(String(names.length));
  if (!names.length) await expect(schedule(page).getByText('No scheduled examinations.', { exact: true })).toBeVisible();
  else {
    for (const name of names) await expect(schedule(page).getByText(name, { exact: true })).toBeVisible();
    await expect(schedule(page).locator('p.font-medium')).toHaveText(names);
  }
}
test('renders empty My Examinations with correct headers, filter controls and pagination', async ({ studentPage: page }) => {
  await openExams(page);
  await expect(page.getByText('View your eligible examinations.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Examination', 'Description', 'Details', 'Status']);
  await expect(search(page)).toHaveAttribute('placeholder', 'Search exams...');
  await expect(search(page)).toHaveValue('');
  await expect(status(page)).toHaveValue('ALL');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(size(page)).toHaveValue('10');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  await dashboardSchedule(page, []);
});
test('renders exactly six eligible exam summaries across three stored statuses with subject, date and IST time', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await range(page, 1, 6, 6);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'SCHEDULED', 'ONGOING', 'COMPLETED']);
  expect((await resourceRows(page)).map(r => r.id)).toEqual(ELIGIBLE.map(e => e.id));
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
});
test('includes eligible exams across all four stored exam types, including separate exams for the same subject', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill(DS);
  await rows(page, [BASE_ROWS[0], BASE_ROWS[5]]);
  await search(page).fill(NODE);
  await rows(page, [BASE_ROWS[3]]);
  await search(page).fill(REACT);
  await rows(page, [BASE_ROWS[1], BASE_ROWS[4]]);
});
test('never exposes cancelled examinations or their filter option even if the exact name matches', async ({ page }) => {
  await openSeeded(page, { exams: [CANCELLED] });
  await rows(page, []);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await search(page).fill(CANCELLED.name);
  await rows(page, []);
  await dashboardSchedule(page, []);
});
test('excludes examinations belonging to another student’s course even if the teacher is shared', async ({ page }) => {
  await openSeeded(page, { ...BASE_FIXTURE, coursePatches: [{ id: 'CR003', teacherId: 'TCH001' }],
    subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT], exams: [...BASE_FIXTURE.exams, FOREIGN_EXAM] });
  await rows(page, BASE_ROWS);
  await search(page).fill('Mathematics');
  await rows(page, []);
});
test('includes exam in newly active enrolled course regardless of assigned teacher', async ({ page }) => {
  await openSeeded(page, { subjects: [FOREIGN_SUBJECT], enrollments: [{ ...FOREIGN_ENROLLMENT, studentId: 'ST001' }], exams: [FOREIGN_EXAM] });
  await rows(page, [makeRow(FOREIGN_EXAM.name, FOREIGN_SUBJECT.name, DAY, '10:00', 'SCHEDULED')]);
  await dashboardSchedule(page, [FOREIGN_EXAM.name]);
});
for (const [label, invalid] of [
  ['missing subject', exam('MISSING-SUB', 'SCHEDULED', { subjectId: 'missing' })],
  ['cross-course subject', exam('MISMATCH', 'SCHEDULED', { subjectId: 'SB003' })],
  ['unowned course with an owned subject ID', exam('WRONG-COURSE', 'SCHEDULED', { courseId: 'CR003' })],
] as const) {
  test('excludes ' + label + ' from exam listing and dashboard', async ({ page }) => {
    await openSeeded(page, { exams: [ELIGIBLE[0], invalid] });
    await rows(page, [BASE_ROWS[0]]);
    await dashboardSchedule(page, [ELIGIBLE[0].name]);
  });
}
test('includes exams on or after enrollment date but excludes earlier exams across all allowed statuses', async ({ page }) => {
  await openSeeded(page, { exams: [
    exam('Before Scheduled', 'SCHEDULED', { examDate: '2026-11-30' }),
    exam('Before Ongoing', 'ONGOING', { examDate: '2026-11-30' }),
    exam('Before Completed', 'COMPLETED', { examDate: '2026-11-30' }),
    exam('Exactly Enrolled', 'SCHEDULED', { examDate: '2026-12-01' }),
    exam('After Enrolled', 'COMPLETED', { examDate: '2026-12-02' }),
  ] });
  await rows(page, [
    makeRow('Exactly Enrolled', DS, '2026-12-01', '10:00', 'SCHEDULED'),
    makeRow('After Enrolled', DS, '2026-12-02', '10:00', 'COMPLETED'),
  ]);
  await dashboardSchedule(page, ['Exactly Enrolled']);
});
test('uses course-specific enrollment date instead of another earlier enrollment', async ({ page }) => {
  await openSeeded(page, { ...BASE_FIXTURE, enrollmentPatches: [{ id: 'EN002', enrollmentDate: '2026-12-20' }] });
  await rows(page, [BASE_ROWS[0], BASE_ROWS[2], BASE_ROWS[3], BASE_ROWS[4], BASE_ROWS[5]]);
  await dashboardSchedule(page, [ELIGIBLE[0].name, ELIGIBLE[3].name, ELIGIBLE[4].name]);
});
for (const state of ['COMPLETED', 'CANCELLED'] as const) {
  test('excludes examinations for ' + state + ' enrollment even with another student still enrolled in that course', async ({ page }) => {
    await openSeeded(page, { ...BASE_FIXTURE, enrollmentPatches: [{ id: 'EN001', status: state }] });
    await rows(page, [BASE_ROWS[1], BASE_ROWS[3], BASE_ROWS[4]]);
    await dashboardSchedule(page, [ELIGIBLE[3].name, ELIGIBLE[4].name]);
  });
}
test('shows no eligible exams when the signed-in student has no active enrollments', async ({ page }) => {
  await openSeeded(page, { ...BASE_FIXTURE, removeEnrollments: ['EN001', 'EN002'] });
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await dashboardSchedule(page, []);
});
test('does not duplicate an exam when multiple eligible enrollments exist for the same course', async ({ page }) => {
  await openSeeded(page, { exams: [ELIGIBLE[0]],
    enrollments: [{ ...FOREIGN_ENROLLMENT, id: 'DUPLICATE-CS', studentId: 'ST001', courseId: 'CR001' }] });
  await rows(page, [BASE_ROWS[0]]);
  await range(page, 1, 1, 1);
});
test('accepts an eligible active enrollment even if another owned enrollment for the same course is terminal', async ({ page }) => {
  await openSeeded(page, { exams: [ELIGIBLE[0]], enrollmentPatches: [{ id: 'EN001', status: 'COMPLETED' }],
    enrollments: [{ ...FOREIGN_ENROLLMENT, id: 'NEW-CS', studentId: 'ST001', courseId: 'CR001', enrollmentDate: DAY }] });
  await rows(page, [BASE_ROWS[0]]);
});
test('retains exam summaries when catalog course and subject become inactive but enrollment remains active', async ({ page }) => {
  await openSeeded(page, { ...BASE_FIXTURE, coursePatches: [{ id: 'CR001', status: 'INACTIVE' }],
    subjectPatches: [{ id: 'SB001', status: 'INACTIVE' }] });
  await rows(page, BASE_ROWS);
});
test('reflects a subject rename and excludes exams whose subject is removed or reassigned', async ({ page }) => {
  await openSeeded(page, { ...BASE_FIXTURE, removeSubjects: ['SB002'], subjectPatches: [
    { id: 'SB001', name: 'Updated Data Structures' }, { id: 'SB003', courseId: 'CR001' },
  ] });
  await rows(page, [
    makeRow(ELIGIBLE[0].name, 'Updated Data Structures', DAY, '10:00', 'SCHEDULED'),
    BASE_ROWS[3], makeRow(ELIGIBLE[5].name, 'Updated Data Structures', '2026-12-12', '11:30', 'COMPLETED'),
  ]);
});
test('uses stored status rather than automatically starting or completing exams when clock time passes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-25T00:00:00Z'));
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await dashboardSchedule(page, [ELIGIBLE[0].name, ELIGIBLE[3].name, ELIGIBLE[4].name]);
});

for (const [label, term, indices] of [
  ['exam name', 'midterm', [0, 4]],
  ['current subject name', 'react.js', [1, 4]],
  ['case and surrounding whitespace', '  ALGORITHMS FINAL  ', [2]],
  ['exact exam date', DAY, [0, 1]],
  ['partial start time', '16:30', [3]],
  ['IST label', 'IST', [0, 1, 2, 3, 4, 5]],
  ['combined subject and date', 'react.js 2026-12-18', [1]],
  ['whitespace only', '   ', [0, 1, 2, 3, 4, 5]],
] as const) {
  test('search supports ' + label, async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await search(page).fill(term);
    await rows(page, indices.map(i => BASE_ROWS[i]));
    await range(page, 1, indices.length, indices.length);
  });
}
test('shows zero results and restores all rows on clearing no-match search', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('nonexistent exam');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  await search(page).clear();
  await rows(page, BASE_ROWS);
});
test('does not expose or search internal IDs, course names, exam descriptions, marks, duration or status text', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  for (const term of ['E2E-SCHEDULED', 'CS101', 'Computer Science', 'Synthetic private exam description', '100', '120', 'SCHEDULED']) {
    await expect(table(page).getByText(term, { exact: true })).toHaveCount(term === 'SCHEDULED' ? 3 : 0);
    await search(page).fill(term);
    await rows(page, []);
    await search(page).clear();
  }
  await rows(page, BASE_ROWS);
});
for (const state of ['SCHEDULED', 'ONGOING', 'COMPLETED'] as const) {
  test('filters ' + state + ' and restores all eligible examinations', async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await status(page).selectOption(state);
    const filtered = BASE_ROWS.filter(r => r[3] === state);
    await rows(page, filtered);
    await range(page, 1, filtered.length, filtered.length);
    await status(page).selectOption('ALL');
    await rows(page, BASE_ROWS);
  });
}
test('combines name/subject search and status with AND semantics and recovers from zero matches', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill(REACT);
  await status(page).selectOption('COMPLETED');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await status(page).selectOption('ONGOING');
  await rows(page, [BASE_ROWS[1]]);
  await search(page).clear();
  await rows(page, [BASE_ROWS[1]]);
  await status(page).selectOption('ALL');
  await rows(page, BASE_ROWS);
});
test('dashboard lists only scheduled eligible exams regardless of exam-list filters', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await status(page).selectOption('COMPLETED');
  await rows(page, [BASE_ROWS[2], BASE_ROWS[5]]);
  await dashboardSchedule(page, [ELIGIBLE[0].name, ELIGIBLE[3].name, ELIGIBLE[4].name]);
  await openExams(page);
  await rows(page, BASE_ROWS);
});

test('traverses all 36 eligible exams in order without duplicates or cancelled/foreign rows and navigates backward', async ({ page }) => {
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
test('supports all four page sizes and resets to page one on size changes', async ({ page }) => {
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
test('resets page one on search when filtered exams still span multiple pages', async ({ page }) => {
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
test('resets page one on status filter when scheduled exams still span multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await status(page).selectOption('SCHEDULED');
  const filtered = MANY_ROWS.filter(r => r[3] === 'SCHEDULED');
  expect(filtered).toHaveLength(24);
  await rows(page, filtered.slice(0, 10));
  await range(page, 1, 10, 24);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, filtered.slice(10, 20));
  await range(page, 11, 20, 24);
  await status(page).selectOption('ALL');
  await rows(page, MANY_ROWS.slice(0, 10));
});
async function snapshot(page: Page): Promise<Exam[]> {
  return page.evaluate(async () => {
    const path = '/src/mocks/exam.repository.ts';
    const { examRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(examRepository.exams);
  });
}
test('exam list is read-only and filtering does not modify exam repository', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /create exam|edit exam|delete exam|start exam|cancel exam|complete exam/i })).toHaveCount(0);
  await search(page).fill(REACT);
  await status(page).selectOption('ONGOING');
  await rows(page, [BASE_ROWS[1]]);
  await dashboardSchedule(page, [ELIGIBLE[0].name, ELIGIBLE[3].name, ELIGIBLE[4].name]);
  await openExams(page);
  await rows(page, BASE_ROWS);
  expect(await snapshot(page)).toEqual(before);
});
test('returns detached exam summaries rather than full mutable academic records', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  const data = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const first: StudentResourceRow[] = await studentPortalService.getResources('exams');
    first[0].name = 'Mutated copy';
    first[0].status = 'CANCELLED';
    first.pop();
    return studentPortalService.getResources('exams');
  });
  expect(data).toEqual(BASE_ROWS.map((r, i) => ({ id: ELIGIBLE[i].id, name: r[0], description: r[1], details: r[2], status: r[3] })));
  expect(await snapshot(page)).toEqual(before);
  await rows(page, BASE_ROWS);
});
test('rejects direct student calls to admin-only exam read/create/update/status/delete functions', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  const errors = await page.evaluate(async input => {
    const path = '/src/features/exams/services/exam.service.ts';
    const { examService } = await import(/* @vite-ignore */ path);
    const errors = [];
    for (const operation of [
      () => examService.getOptions(), () => examService.getExam('E2E-SCHEDULED'),
      () => examService.createExam(input), () => examService.updateExam('E2E-SCHEDULED', input),
      () => examService.updateStatus('E2E-SCHEDULED', 'CANCELLED'), () => examService.deleteExam('E2E-SCHEDULED'),
    ]) {
      try { await operation(); errors.push(null); }
      catch (e) { const error = e as { code: string; statusCode: number }; errors.push({ code: error.code, statusCode: error.statusCode }); }
    }
    return errors;
  }, DEFAULT);
  expect(errors).toEqual(Array(6).fill({ code: 'FORBIDDEN', statusCode: 403 }));
  expect(await snapshot(page)).toEqual(before);
  await rows(page, BASE_ROWS);
});

async function openAdminExams(page: Page, now: Date, fixture: Fixture = {}) {
  // Freeze browser time before sign-in for mock token expiry and IST scheduling.
  await page.clock.setFixedTime(now);
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'ADMIN');
  // Wait for the lazy dashboard and completed initial dashboard query, not just the shell.
  await expect(heading(page, 'Admin Dashboard')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Dashboard statistics', exact: true })).toBeVisible();
  await navigateTo(page, 'ADMIN', 'Exams');
  await expect(heading(page, 'Exam Management')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Examination records', exact: true })).toBeVisible();
}
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const adminRow = (page: Page, name: string) => page.getByRole('table', { name: 'Examination records', exact: true })
  .getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
async function confirmAction(page: Page, name: string, action: string) {
  await adminRow(page, name).getByRole('button', { name: action, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm Exam Action', exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}
async function createExam(page: Page, course: string, subject: string, name: string) {
  await button(page, 'Create Exam').click();
  await expect(heading(page, 'Create Exam')).toBeVisible();
  await field(page, 'Course').selectOption(course);
  await field(page, 'Subject').selectOption(subject);
  await field(page, 'Exam Type').selectOption('MIDTERM');
  await field(page, 'Exam Name').fill(name);
  await field(page, 'Exam Date (IST)').fill(DAY);
  await field(page, 'Start Time (IST)').fill('10:00');
  await field(page, 'Duration (Minutes)').fill('120');
  await field(page, 'Total Marks').fill('100');
  await field(page, 'Passing Marks').fill('40');
  await field(page, 'Description').fill('Synthetic admin private exam');
  await button(page, 'Create Exam').click();
  await expect(heading(page, 'Exam Details')).toBeVisible();
}
async function studentAfterAdmin(page: Page, names: string[]) {
  await switchRole(page, 'STUDENT');
  await dashboardSchedule(page, names);
  await openExams(page);
}
test('shows actual admin-created eligible exam and matching dashboard schedule', async ({ page }) => {
  await openAdminExams(page, BEFORE);
  await createExam(page, 'CR001', 'SB001', 'Student Shared Exam');
  await studentAfterAdmin(page, ['Student Shared Exam']);
  await rows(page, [makeRow('Student Shared Exam', DS, DAY, '10:00', 'SCHEDULED')]);
  await range(page, 1, 1, 1);
});
test('does not expose an actual admin-created exam for an unowned course', async ({ page }) => {
  await openAdminExams(page, BEFORE, { subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT] });
  await createExam(page, 'CR003', FOREIGN_SUBJECT.id, 'Unowned Admin Exam');
  await studentAfterAdmin(page, []);
  await rows(page, []);
});
test('reflects actual admin exam rename and rescheduling with new date/time and current subject', async ({ page }) => {
  await openAdminExams(page, BEFORE, { exams: [ELIGIBLE[0]] });
  await adminRow(page, ELIGIBLE[0].name).getByRole('button', { name: 'Edit exam', exact: true }).click();
  await expect(heading(page, 'Edit Exam')).toBeVisible();
  await field(page, 'Exam Name').fill('Rescheduled Student Exam');
  await field(page, 'Exam Date (IST)').fill('2026-12-19');
  await field(page, 'Start Time (IST)').fill('13:30');
  await button(page, 'Update Exam').click();
  await expect(heading(page, 'Exam Details')).toBeVisible();
  await studentAfterAdmin(page, ['Rescheduled Student Exam']);
  await rows(page, [makeRow('Rescheduled Student Exam', DS, '2026-12-19', '13:30', 'SCHEDULED')]);
});
test('makes a previously ineligible exam visible after real admin rescheduling to enrollment date', async ({ page }) => {
  await openAdminExams(page, BEFORE, { exams: [ELIGIBLE[0]], enrollmentPatches: [{ id: 'EN001', enrollmentDate: '2026-12-19' }] });
  await adminRow(page, ELIGIBLE[0].name).getByRole('button', { name: 'Edit exam', exact: true }).click();
  await expect(heading(page, 'Edit Exam')).toBeVisible();
  await field(page, 'Exam Date (IST)').fill('2026-12-19');
  await button(page, 'Update Exam').click();
  await expect(heading(page, 'Exam Details')).toBeVisible();
  await studentAfterAdmin(page, [ELIGIBLE[0].name]);
  await rows(page, [makeRow(ELIGIBLE[0].name, DS, '2026-12-19', '10:00', 'SCHEDULED')]);
});
for (const [action, initial, target, now] of [
  ['Cancel', 'SCHEDULED', 'CANCELLED', BEFORE],
  ['Start', 'SCHEDULED', 'ONGOING', DURING],
  ['Complete', 'ONGOING', 'COMPLETED', END],
] as const) {
  test('reflects actual admin ' + action.toLowerCase() + ' transition on student list and dashboard', async ({ page }) => {
    await openAdminExams(page, now, { exams: [{ ...ELIGIBLE[0], status: initial }] });
    await confirmAction(page, ELIGIBLE[0].name, action);
    await expect(adminRow(page, ELIGIBLE[0].name).getByRole('cell', { name: target, exact: true })).toBeVisible();
    await studentAfterAdmin(page, []);
    if (target === 'CANCELLED') {
      await rows(page, []);
      await range(page, 0, 0, 0);
      await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
    } else {
      await rows(page, [makeRow(ELIGIBLE[0].name, DS, DAY, '10:00', target)]);
      await status(page).selectOption(target);
      await range(page, 1, 1, 1);
    }
  });
}
test('removes actual admin-deleted exam from student listing and dashboard', async ({ page }) => {
  await openAdminExams(page, BEFORE, { exams: [ELIGIBLE[0]] });
  await confirmAction(page, ELIGIBLE[0].name, 'Delete exam');
  await expect(heading(page, 'No exams found.')).toBeVisible();
  await studentAfterAdmin(page, []);
  await rows(page, []);
  await range(page, 0, 0, 0);
});

test('shows loader while initial exam query is pending and renders rows after release', async ({ studentPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getResources.bind(studentPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    studentPortalService.getResources = async (resource: StudentResource) => {
      if (resource === 'exams') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseStudentExamsE2E: () => {
      studentPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'STUDENT', 'My Exams');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentExamsE2E?: () => void }).__releaseStudentExamsE2E?.());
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
      if (resource === 'exams') throw new Error('Synthetic student exam failure');
      return original(resource);
    };
    Object.assign(window, { __restoreStudentExamsE2E: () => { studentPortalService.getResources = original; } });
  });
  await navigateTo(page, 'STUDENT', 'My Exams');
  await expect(errorState(page)).toContainText('Synthetic student exam failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreStudentExamsE2E?: () => void }).__restoreStudentExamsE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again', exact: true }).click();
  await ready(page);
  await rows(page, BASE_ROWS);
});
test('supports mobile navigation, search and filtering in a 390px viewport without document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await search(page).fill(REACT);
  await status(page).selectOption('ONGOING');
  await rows(page, [BASE_ROWS[1]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    try { await studentPortalService.getResources('exams'); return null; }
    catch (e) { const error = e as { code: string; statusCode: number }; return { code: error.code, statusCode: error.statusCode }; }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}
for (const state of ['INACTIVE', 'MISSING'] as const) {
  test('denies exam data for a linked student profile that is ' + state.toLowerCase(), async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { studentState: state });
    await signIn(page, 'STUDENT');
    await navigateTo(page, 'STUDENT', 'My Exams');
    await expect(errorState(page)).toContainText('No active student profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}
test('redirects anonymous route access and rejects direct mock-service calls', async ({ page }) => {
  await page.goto(ROUTES.STUDENT.EXAMS);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});
test('denies ADMIN access to student exam route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.EXAMS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
test('denies TEACHER access to student exam route and mock service', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.EXAMS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
