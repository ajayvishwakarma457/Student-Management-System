import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Exam } from '../../../src/features/exams/types/exam.types';
import type { Result, Grade, ResultStatus, StudentReportCard } from '../../../src/features/results/types/result.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { StudentResource, StudentResourceRow } from '../../../src/features/student-portal/types/student-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const DS = 'Data Structures';
const ALGO = 'Algorithms';
const REACT = 'React.js';
const NODE = 'Node.js';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'My Results', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search records', exact: true });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter status', exact: true });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => button(page, 'Next page');
const previous = (page: Page) => button(page, 'Previous page');
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load results' });
const metric = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
type Row = [string, string, string, ResultStatus];
const makeRow = (name: string, r: Result): Row =>
  [name, r.marksObtained + '/' + r.totalMarks, r.percentage + '% · Grade ' + r.grade, r.status];

async function ready(page: Page) {
  await expectPath(page, ROUTES.STUDENT.RESULTS);
  await expect(heading(page, 'My Results')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openResults(page: Page) {
  await navigateTo(page, 'STUDENT', 'My Results');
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
    return studentPortalService.getResources('results');
  });
}
interface Fixture {
  coursePatches?: (Partial<Course> & Pick<Course, 'id'>)[];
  subjectPatches?: (Partial<Subject> & Pick<Subject, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  subjects?: Subject[];
  enrollments?: Enrollment[];
  exams?: Exam[];
  results?: Result[];
  removeExams?: string[];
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
    const resultPath = '/src/mocks/result.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { examRepository } = await import(/* @vite-ignore */ examPath);
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    const { resultRepository } = await import(/* @vite-ignore */ resultPath);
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
    examRepository.exams = examRepository.exams.filter((e: Exam) => !input.removeExams?.includes(e.id));
    resultRepository.results.push(...(input.results ?? []));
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
  await openResults(page);
}
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const reportTable = (page: Page) => page.getByRole('table', { name: 'Student examination results', exact: true });
const reportError = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load report card' });
const reportValue = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('xpath=following-sibling::p[1]');
const exam = (id: string, overrides: Partial<Exam> = {}): Exam => ({
  id, name: id, courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM', examDate: '2026-12-10',
  startTime: '10:00', duration: 60, totalMarks: 100, passingMarks: 40,
  description: 'Synthetic private exam information', status: 'COMPLETED', createdAt: STAMP, updatedAt: STAMP,
  ...overrides,
});
const EXAMS = [
  exam('E2E-DS', { name: 'Data Structures Midterm' }),
  exam('E2E-ALGO', { name: 'Algorithms Final', subjectId: 'SB002', type: 'FINAL', totalMarks: 75, passingMarks: 30 }),
  exam('E2E-REACT', { name: 'React Practical', courseId: 'CR002', subjectId: 'SB003', type: 'PRACTICAL', totalMarks: 80, passingMarks: 32 }),
  exam('E2E-NODE', { name: 'Node Unit Test', courseId: 'CR002', subjectId: 'SB004', type: 'UNIT_TEST', totalMarks: 50, passingMarks: 20 }),
  exam('E2E-RETAKE', { name: 'Data Structures Retake', totalMarks: 50, passingMarks: 20, examDate: '2026-12-11' }),
  exam('E2E-PRACTICAL', { name: 'Algorithms Practical', subjectId: 'SB002', totalMarks: 50, passingMarks: 20, examDate: '2026-12-12' }),
  exam('E2E-FAIL', { name: 'Node Final', courseId: 'CR002', subjectId: 'SB004', type: 'FINAL', examDate: '2026-12-13' }),
];
function result(id: string, e: Exam, marks: number, grade: Grade, state: ResultStatus, overrides: Partial<Result> = {}): Result {
  return { id, examId: e.id, studentId: 'ST001', enrollmentId: e.courseId === 'CR002' ? 'EN002' : 'EN001',
    marksObtained: marks, totalMarks: e.totalMarks, passingMarks: e.passingMarks,
    percentage: Number((marks / e.totalMarks * 100).toFixed(2)), grade, status: state,
    remarks: 'Synthetic private result remark', createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const OWN = [
  result('E2E-R1', EXAMS[0], 95, 'A+', 'PASS'),
  result('E2E-R2', EXAMS[1], 61, 'A', 'PASS'),
  result('E2E-R3', EXAMS[2], 57, 'B+', 'PASS'),
  result('E2E-R4', EXAMS[3], 32, 'B', 'PASS'),
  result('E2E-R5', EXAMS[4], 25, 'C', 'PASS'),
  result('E2E-R6', EXAMS[5], 20, 'D', 'PASS'),
  result('E2E-R7', EXAMS[6], 0, 'F', 'FAIL'),
];
const OTHER = [
  result('E2E-OTHER-1', EXAMS[0], 100, 'A+', 'PASS', { studentId: 'ST002', enrollmentId: 'EN003' }),
  result('E2E-OTHER-2', EXAMS[1], 1, 'F', 'FAIL', { studentId: 'ST002', enrollmentId: 'EN003' }),
];
const subjectNames = [DS, ALGO, REACT, NODE, DS, ALGO, NODE];
const BASE_ROWS = OWN.map((r, i) => makeRow(EXAMS[i].name, r));
const BASE_FIXTURE = { exams: EXAMS, results: [...OWN, ...OTHER] };
const FOREIGN_SUBJECT: Subject = { id: 'E2E-MATH', name: 'Applied Mathematics', code: 'E2E-MATH',
  courseId: 'CR003', credits: 3, status: 'ACTIVE', description: '', createdAt: STAMP, updatedAt: STAMP };
const FOREIGN_ENROLLMENT: Enrollment = { id: 'E2E-MATH-EN', studentId: 'ST002', courseId: 'CR003',
  enrollmentDate: '2026-12-01', status: 'ACTIVE', notes: '', createdAt: STAMP, updatedAt: STAMP };
const FOREIGN_EXAM = exam('E2E-MATH-EXAM', { name: 'Foreign Mathematics Exam', courseId: 'CR003', subjectId: FOREIGN_SUBJECT.id });
const FOREIGN_RESULT = result('E2E-MATH-R', FOREIGN_EXAM, 100, 'A+', 'PASS', { studentId: 'ST002', enrollmentId: FOREIGN_ENROLLMENT.id });
const MANY_EXAMS = Array.from({ length: 29 }, (_, i) => exam('E2E-EXTRA-' + i, {
  name: (i < 22 ? 'Foundation ' : 'Advanced ') + 'Exam ' + String(i + 1).padStart(2, '0'),
  courseId: i % 2 === 0 ? 'CR001' : 'CR002', subjectId: i % 2 === 0 ? 'SB001' : 'SB003',
  examDate: '2026-12-' + String(i + 1).padStart(2, '0'),
}));
const MANY_RESULTS = MANY_EXAMS.map((e, i) => result('E2E-MANY-R-' + i, e, i < 20 ? 90 : 30, i < 20 ? 'A+' : 'F', i < 20 ? 'PASS' : 'FAIL'));
const MANY_ROWS = [...BASE_ROWS, ...MANY_RESULTS.map((r, i) => makeRow(MANY_EXAMS[i].name, r))];
const MANY_FIXTURE = { exams: [...EXAMS, ...MANY_EXAMS, FOREIGN_EXAM],
  results: [...BASE_FIXTURE.results, ...MANY_RESULTS, FOREIGN_RESULT],
  subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT] };

async function report(page: Page) {
  await button(page, 'My Report Card').click();
  await expect(heading(page, 'Student Report Card')).toBeVisible();
  await expect(reportTable(page)).toBeVisible();
  await expect(table(page)).toHaveCount(0);
}
async function reportRows(page: Page, expected: string[][]) {
  await expect(reportTable(page).locator('tbody tr')).toHaveCount(expected.length);
  await expect(reportTable(page).locator('tbody td')).toHaveText(expected.flat());
  if (!expected.length) await expect(page.getByText('No results recorded.', { exact: true })).toBeVisible();
}
const cardRow = (name: string, subject: string, r: Result) =>
  [name, subject, r.marksObtained + ' / ' + r.totalMarks, r.percentage + '%', r.grade, r.status];
const BASE_CARD = OWN.map((r, i) => cardRow(EXAMS[i].name, subjectNames[i], r));
async function totals(page: Page, total: number, obtained: number, percent: string, state: string) {
  for (const [label, value] of [['Total Marks', String(total)], ['Obtained Marks', String(obtained)], ['Percentage', percent], ['Recorded Result Status', state]]) {
    await expect(reportValue(page, label)).toHaveText(value);
  }
}
async function getReport(page: Page): Promise<StudentReportCard> {
  return page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    return studentPortalService.getReportCard();
  });
}
async function snapshot(page: Page): Promise<Result[]> {
  return page.evaluate(async () => {
    const path = '/src/mocks/result.repository.ts';
    const { resultRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(resultRepository.results);
  });
}
async function dashboard(page: Page, passed: number, pct: string, count?: number, zeroScores = 0) {
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await expect(metric(page, 'Passed Exams')).toHaveText(String(passed));
  await expect(metric(page, 'Overall Percentage')).toHaveText(pct);
  if (count === 0) await expect(page.getByText('No examination results available.', { exact: true })).toBeVisible();
  else if (count !== undefined) {
    const chart = heading(page, 'Academic Performance').locator('../..').locator('.recharts-wrapper');
    await expect(chart).toBeVisible();
    // Recharts draws no rectangle for a zero-height bar, but retains its category label.
    await expect(chart.locator('.recharts-bar-rectangle')).toHaveCount(count - zeroScores);
    if (zeroScores) {
      for (let i = 1; i <= count; i++) await expect(chart.getByText('Exam ' + i, { exact: true })).toBeVisible();
    }
  }
}

test('shows empty results and empty report card with correct controls, identity and pending status', async ({ studentPage: page }) => {
  await openResults(page);
  await expect(page.getByText('View your examination results.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Examination', 'Description', 'Details', 'Status']);
  await expect(search(page)).toHaveAttribute('placeholder', 'Search results...');
  await expect(status(page)).toHaveValue('ALL');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(size(page)).toHaveValue('10');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeDisabled();
  await report(page);
  await expect(page.getByText(RAHUL, { exact: true }).first()).toBeVisible();
  await expect(page.getByText('ROLL001', { exact: true })).toBeVisible();
  await totals(page, 0, 0, 'N/A', 'PENDING');
  await reportRows(page, []);
  await expect(heading(page, 'Exam-wise Performance')).toHaveCount(0);
});
test('shows exactly seven owned results with all grades and rounded percentages, excluding classmates', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await range(page, 1, 7, 7);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'PASS', 'FAIL']);
});
test('shows full report identity, subject names, marks, grades, recorded status and all seven chart categories', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await report(page);
  await expect(reportTable(page).getByRole('columnheader')).toHaveText(['Exam', 'Subject', 'Marks', 'Percentage', 'Grade', 'Result']);
  await reportRows(page, BASE_CARD);
  await totals(page, 505, 290, '57.43%', 'FAIL');
  await expect(page.getByText('ROLL001', { exact: true })).toBeVisible();
  await expect(page.getByText('ROLL002', { exact: true })).toHaveCount(0);
  await expect(page.getByText('This report includes recorded examinations only. It is not a certified final transcript.', { exact: true })).toBeVisible();
  await expect(heading(page, 'Exam-wise Performance')).toBeVisible();
  const chart = heading(page, 'Exam-wise Performance').locator('..').locator('.recharts-wrapper');
  await expect(chart).toBeVisible();
  await expect(chart.locator('.recharts-bar-rectangle')).toHaveCount(6);
  for (let i = 1; i <= 7; i++) await expect(chart.getByText('Exam ' + i, { exact: true })).toBeVisible();
  const data = await getReport(page);
  expect(data).toMatchObject({ studentId: 'ST001', studentName: RAHUL, rollNumber: 'ROLL001',
    totalMarks: 505, marksObtained: 290, percentage: 57.43, status: 'FAIL', passedExams: 6, failedExams: 1 });
  expect(data.items.map(r => r.id)).toEqual(OWN.map(r => r.id));
});
test('report shows full recorded results regardless of list filters; switching back resets list controls', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('Node');
  await status(page).selectOption('FAIL');
  await rows(page, [BASE_ROWS[6]]);
  await report(page);
  await reportRows(page, BASE_CARD);
  await totals(page, 505, 290, '57.43%', 'FAIL');
  await expect(search(page)).toHaveCount(0);
  await button(page, 'My Results').click();
  await ready(page);
  await expect(search(page)).toHaveValue('');
  await expect(status(page)).toHaveValue('ALL');
  await rows(page, BASE_ROWS);
});
test('report is PASS when only recorded result passes even if other exams have no recorded results', async ({ page }) => {
  await openSeeded(page, { exams: EXAMS, results: [OWN[1], ...OTHER] });
  await rows(page, [BASE_ROWS[1]]);
  await report(page);
  await totals(page, 75, 61, '81.33%', 'PASS');
  await reportRows(page, [BASE_CARD[1]]);
  expect(await getReport(page)).toMatchObject({ passedExams: 1, failedExams: 0, percentage: 81.33 });
});
test('zero obtained marks are displayed as 0%, not N/A, and FAIL', async ({ page }) => {
  await openSeeded(page, { exams: EXAMS, results: [OWN[6]] });
  await rows(page, [BASE_ROWS[6]]);
  await report(page);
  await totals(page, 100, 0, '0%', 'FAIL');
  await reportRows(page, [BASE_CARD[6]]);
  await dashboard(page, 0, '0%', 1, 1);
});
test('excludes other student results even for the same exam and excludes other-course results', async ({ page }) => {
  await openSeeded(page, { subjects: [FOREIGN_SUBJECT], enrollments: [FOREIGN_ENROLLMENT],
    exams: [...EXAMS, FOREIGN_EXAM], results: [...OTHER, FOREIGN_RESULT] });
  await rows(page, []);
  await report(page);
  await reportRows(page, []);
  await totals(page, 0, 0, 'N/A', 'PENDING');
  await dashboard(page, 0, 'N/A', 0);
});
for (const [label, invalid] of [
  ['missing exam', { ...OWN[0], examId: 'MISSING-EXAM' }],
  ['missing enrollment', { ...OWN[0], enrollmentId: 'MISSING-ENROLLMENT' }],
  ['another student enrollment', { ...OWN[0], enrollmentId: 'EN003' }],
  ['mismatched enrollment course', { ...OWN[0], enrollmentId: 'EN002' }],
] as const) {
  test('excludes own result with ' + label + ' in list, report and dashboard', async ({ page }) => {
    await openSeeded(page, { exams: EXAMS, results: [invalid, OWN[1]] });
    await rows(page, [BASE_ROWS[1]]);
    await report(page);
    await totals(page, 75, 61, '81.33%', 'PASS');
    await reportRows(page, [BASE_CARD[1]]);
    await dashboard(page, 1, '81.33%', 1);
  });
}
for (const state of ['COMPLETED', 'CANCELLED'] as const) {
  test('retains historical recorded results after enrollment becomes ' + state, async ({ page }) => {
    await openSeeded(page, { ...BASE_FIXTURE, enrollmentPatches: [{ id: 'EN001', status: state }, { id: 'EN002', status: state }] });
    await rows(page, BASE_ROWS);
    await report(page);
    await reportRows(page, BASE_CARD);
    await totals(page, 505, 290, '57.43%', 'FAIL');
  });
}
test('excludes historical results if the linked enrollment or exam is removed', async ({ page }) => {
  await openSeeded(page, { ...BASE_FIXTURE, removeEnrollments: ['EN001'], removeExams: [EXAMS[2].id] });
  await rows(page, [BASE_ROWS[3], BASE_ROWS[6]]);
  await report(page);
  await reportRows(page, [BASE_CARD[3], BASE_CARD[6]]);
  await totals(page, 150, 32, '21.33%', 'FAIL');
});
test('keeps recorded marks and statuses when catalog becomes inactive; displays current names', async ({ page }) => {
  const renamed = { ...EXAMS[0], name: 'Renamed Examination' };
  await openSeeded(page, { exams: [renamed], results: [OWN[0]], coursePatches: [{ id: 'CR001', status: 'INACTIVE' }],
    subjectPatches: [{ id: 'SB001', name: 'Renamed Subject', status: 'INACTIVE' }] });
  await rows(page, [makeRow(renamed.name, OWN[0])]);
  await report(page);
  await reportRows(page, [cardRow(renamed.name, 'Renamed Subject', OWN[0])]);
  await totals(page, 100, 95, '95%', 'PASS');
});
test('uses unavailable subject fallback for historical record when subject reference is missing', async ({ page }) => {
  await openSeeded(page, { exams: [EXAMS[0]], results: [OWN[0]], removeSubjects: ['SB001'] });
  await rows(page, [BASE_ROWS[0]]);
  await report(page);
  await reportRows(page, [cardRow(EXAMS[0].name, 'Unavailable subject', OWN[0])]);
  await totals(page, 100, 95, '95%', 'PASS');
});
test('includes an owned recorded result for an additional course without teacher restrictions', async ({ page }) => {
  const earned = { ...FOREIGN_RESULT, studentId: 'ST001' };
  await openSeeded(page, { exams: [FOREIGN_EXAM], results: [earned], subjects: [FOREIGN_SUBJECT],
    enrollments: [{ ...FOREIGN_ENROLLMENT, studentId: 'ST001' }] });
  await rows(page, [makeRow(FOREIGN_EXAM.name, earned)]);
  await report(page);
  await reportRows(page, [cardRow(FOREIGN_EXAM.name, FOREIGN_SUBJECT.name, earned)]);
  await totals(page, 100, 100, '100%', 'PASS');
});

for (const [label, term, indices] of [
  ['exam name', 'Data Structures', [0, 4]],
  ['marks', '61/75', [1]],
  ['rounded percentage', '81.33%', [1]],
  ['grade', 'Grade A+', [0]],
  ['case and surrounding whitespace', '  nOdE  ', [3, 6]],
  ['combined name and obtained marks', 'Midterm 95/100', [0]],
  ['blank trimmed search', '  ', [0, 1, 2, 3, 4, 5, 6]],
] as const) {
  test('search supports ' + label, async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await search(page).fill(term);
    await rows(page, indices.map(i => BASE_ROWS[i]));
    await range(page, 1, indices.length, indices.length);
  });
}
test('does not expose or search internal identifiers, private remarks, student names or unshown status text', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  for (const term of ['E2E-R1', 'EN001', 'ST001', 'ROLL001', 'Synthetic private result remark', PRIYA, RAHUL, 'PASS', 'FAIL']) {
    await search(page).fill(term);
    await rows(page, []);
    await range(page, 0, 0, 0);
  }
  await search(page).fill('');
  await rows(page, BASE_ROWS);
  await report(page);
  await expect(reportTable(page)).not.toContainText('Synthetic private result remark');
  await expect(reportTable(page)).not.toContainText(PRIYA);
});
test('clears no-match search and restores rows and paging', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('no such exam');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await search(page).fill('');
  await rows(page, BASE_ROWS);
  await range(page, 1, 7, 7);
});
for (const state of ['PASS', 'FAIL'] as const) {
  test('filters ' + state + ' and restores all results', async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await status(page).selectOption(state);
    const selected = BASE_ROWS.filter(r => r[3] === state);
    await rows(page, selected);
    await range(page, 1, selected.length, selected.length);
    await status(page).selectOption('ALL');
    await rows(page, BASE_ROWS);
  });
}
test('combines search and status using AND semantics and recovers when no match', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('Node');
  await status(page).selectOption('PASS');
  await rows(page, [BASE_ROWS[3]]);
  await status(page).selectOption('FAIL');
  await rows(page, [BASE_ROWS[6]]);
  await search(page).fill('Algorithms');
  await rows(page, []);
  await status(page).selectOption('ALL');
  await rows(page, [BASE_ROWS[1], BASE_ROWS[5]]);
});
test('traverses all 36 owned results without duplicates or foreign records, then navigates backward', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  for (let start = 0; start < 36; start += 10) {
    await rows(page, MANY_ROWS.slice(start, start + 10));
    await range(page, start + 1, Math.min(start + 10, 36), 36);
    if (start < 30) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await previous(page).click();
  await rows(page, MANY_ROWS.slice(20, 30));
});
test('supports all page sizes and resets on size change', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await size(page).selectOption('25');
  await rows(page, MANY_ROWS.slice(0, 25));
  await range(page, 1, 25, 36);
  await next(page).click();
  await rows(page, MANY_ROWS.slice(25));
  for (const limit of ['50', '100', '10']) {
    await size(page).selectOption(limit);
    await rows(page, MANY_ROWS.slice(0, Number(limit)));
    await range(page, 1, Math.min(36, Number(limit)), 36);
    await expect(previous(page)).toBeDisabled();
  }
});
test('resets page on search when matching results still span multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await search(page).fill('Foundation');
  const matches = MANY_ROWS.filter(r => r[0].startsWith('Foundation'));
  await rows(page, matches.slice(0, 10));
  await range(page, 1, 10, 22);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page, matches.slice(10, 20));
});
test('resets page on status change and returns to first page on clearing filter', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await status(page).selectOption('PASS');
  const matches = MANY_ROWS.filter(r => r[3] === 'PASS');
  await rows(page, matches.slice(0, 10));
  await range(page, 1, 10, 26);
  await next(page).click();
  await rows(page, matches.slice(10, 20));
  await status(page).selectOption('ALL');
  await rows(page, MANY_ROWS.slice(0, 10));
});
test('report includes all 36 results even if list is limited to one page', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await report(page);
  const extras = MANY_RESULTS.map((r, i) => cardRow(MANY_EXAMS[i].name, i % 2 === 0 ? DS : REACT, r));
  await reportRows(page, [...BASE_CARD, ...extras]);
  const expectedTotal = 505 + 29 * 100;
  const expectedObtained = 290 + 20 * 90 + 9 * 30;
  await totals(page, expectedTotal, expectedObtained, '69.31%', 'FAIL');
});
test('dashboard weighted percentage and pass count match report independently of listing filter', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await status(page).selectOption('FAIL');
  await rows(page, [BASE_ROWS[6]]);
  await dashboard(page, 6, '57.43%', 7, 1);
  const data = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    return studentPortalService.getDashboard();
  });
  expect(data.statistics).toMatchObject({ totalResults: 7, passedExams: 6, failedExams: 1, overallPercentage: 57.43 });
  expect(data.performance).toEqual(OWN.map((r, i) => ({ name: 'Exam ' + (i + 1), percentage: r.percentage })));
});
test('result list and report are read-only; printing calls window.print and preserves repository', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('spinbutton')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /save results|delete result|edit result|publish result/i })).toHaveCount(0);
  await status(page).selectOption('FAIL');
  await report(page);
  await expect(reportTable(page).getByRole('button')).toHaveCount(0);
  await expect(reportTable(page).getByRole('spinbutton')).toHaveCount(0);
  await page.evaluate(() => {
    let printCount = 0;
    window.print = () => { printCount++; };
    Object.assign(window, { __studentResultPrintCount: () => printCount });
  });
  await button(page, 'Print Report').click();
  expect(await page.evaluate(() => (window as Window & { __studentResultPrintCount?: () => number }).__studentResultPrintCount?.())).toBe(1);
  expect(await snapshot(page)).toEqual(before);
});
test('returns detached result summary and report item copies without mutating repository', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const list = await studentPortalService.getResources('results');
    list[0].name = 'Mutated copy'; list.pop();
    const card = await studentPortalService.getReportCard();
    card.items[0].marksObtained = -1; card.items.pop();
  });
  expect(await resourceRows(page)).toEqual(BASE_ROWS.map(([name, description, details, status], i) => ({ id: OWN[i].id, name, description, details, status })));
  expect((await getReport(page)).items.map(r => r.marksObtained)).toEqual(OWN.map(r => r.marksObtained));
  expect(await snapshot(page)).toEqual(before);
});
test('denies direct student calls to administrative result options, roster, report, save and delete', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const before = await snapshot(page);
  const errors = await page.evaluate(async () => {
    const path = '/src/features/results/services/result.service.ts';
    const { resultService } = await import(/* @vite-ignore */ path);
    const errors = [];
    for (const operation of [
      () => resultService.getOptions(), () => resultService.getResults('E2E-DS'),
      () => resultService.getReportCard('ST002'),
      () => resultService.saveBulkResults({ examId: 'E2E-DS', records: [{ studentId: 'ST001', marksObtained: 0, remarks: 'Forbidden synthetic write' }] }),
      () => resultService.deleteResult('E2E-R1'),
    ]) {
      try { await operation(); errors.push(null); }
      catch (e) { const err = e as { code: string; statusCode: number }; errors.push({ code: err.code, statusCode: err.statusCode }); }
    }
    return errors;
  });
  expect(errors).toEqual(Array(5).fill({ code: 'FORBIDDEN', statusCode: 403 }));
  expect(await snapshot(page)).toEqual(before);
  await rows(page, BASE_ROWS);
});

async function openAdminEditor(page: Page, fixture: Fixture, examId = EXAMS[0].id) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'ADMIN');
  await expect(heading(page, 'Admin Dashboard')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Dashboard statistics', exact: true })).toBeVisible();
  await navigateTo(page, 'ADMIN', 'Results');
  await expect(heading(page, 'Result Management')).toBeVisible();
  await page.getByLabel('Select Completed Exam', { exact: true }).selectOption(examId);
  await expect(reportTable(page)).toBeVisible();
}
const marks = (page: Page, name: string) => page.getByRole('spinbutton', { name: 'Marks for ' + name, exact: true });
const adminRow = (page: Page, name: string) => reportTable(page).getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
async function saveAdminResults(page: Page) {
  await button(page, 'Save Results').click();
  await expect(page.getByText('Results saved successfully.', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/^\d+ unsaved changes\.$/)).toHaveCount(0);
  await expect(button(page, 'Save Results')).toBeDisabled();
}
async function studentAfterAdmin(page: Page, passed: number, pct: string, count: number) {
  await switchRole(page, 'STUDENT');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toBeVisible();
  await dashboard(page, passed, pct, count);
  await openResults(page);
}
test('shows actual admin-saved personal marks and excludes other student results in dashboard, list and report', async ({ page }) => {
  await openAdminEditor(page, { exams: EXAMS });
  await marks(page, RAHUL).fill('85');
  await marks(page, PRIYA).fill('35');
  await saveAdminResults(page);
  await studentAfterAdmin(page, 1, '85%', 1);
  const earned = result('unused', EXAMS[0], 85, 'A', 'PASS');
  await rows(page, [makeRow(EXAMS[0].name, earned)]);
  await report(page);
  await reportRows(page, [cardRow(EXAMS[0].name, DS, earned)]);
  await totals(page, 100, 85, '85%', 'PASS');
});
test('reflects actual admin correction across passing threshold without creating duplicate result', async ({ page }) => {
  const fail = result('E2E-CORRECT', EXAMS[0], 39, 'F', 'FAIL');
  await openAdminEditor(page, { exams: EXAMS, results: [fail] });
  await expect(marks(page, RAHUL)).toHaveValue('39');
  await marks(page, RAHUL).fill('40');
  await saveAdminResults(page);
  await studentAfterAdmin(page, 1, '40%', 1);
  const corrected = result(fail.id, EXAMS[0], 40, 'D', 'PASS');
  await rows(page, [makeRow(EXAMS[0].name, corrected)]);
  await report(page);
  await reportRows(page, [cardRow(EXAMS[0].name, DS, corrected)]);
  await totals(page, 100, 40, '40%', 'PASS');
  expect((await getReport(page)).items.map(r => r.id)).toEqual([fail.id]);
});
test('shows actual admin-calculated rounded percentage for a non-100-mark exam', async ({ page }) => {
  await openAdminEditor(page, { exams: EXAMS }, EXAMS[1].id);
  await marks(page, RAHUL).fill('61');
  await saveAdminResults(page);
  await studentAfterAdmin(page, 1, '81.33%', 1);
  await rows(page, [BASE_ROWS[1]]);
  await report(page);
  await reportRows(page, [BASE_CARD[1]]);
  await totals(page, 75, 61, '81.33%', 'PASS');
});
test('removes actual admin-deleted result, preserves classmate result, and resets own report to pending', async ({ page }) => {
  await openAdminEditor(page, { exams: EXAMS, results: [OWN[0], OTHER[0]] });
  await adminRow(page, RAHUL).getByRole('button', { name: 'Delete result', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Result', exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(marks(page, RAHUL)).toHaveValue('');
  await expect(marks(page, PRIYA)).toHaveValue('100');
  await studentAfterAdmin(page, 0, 'N/A', 0);
  await rows(page, []);
  await report(page);
  await reportRows(page, []);
  await totals(page, 0, 0, 'N/A', 'PENDING');
  expect((await snapshot(page)).map(r => r.id)).toEqual([OTHER[0].id]);
});

test('shows loading indicator while result list query waits and renders on release', async ({ studentPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getResources.bind(studentPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    studentPortalService.getResources = async (resource: StudentResource) => {
      if (resource === 'results') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseStudentResultsE2E: () => { studentPortalService.getResources = original; release(); } });
  });
  await navigateTo(page, 'STUDENT', 'My Results');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentResultsE2E?: () => void }).__releaseStudentResultsE2E?.());
  await ready(page);
  await rows(page, BASE_ROWS);
});
test('shows list service failure and recovers through Try Again', async ({ studentPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getResources.bind(studentPortalService);
    studentPortalService.getResources = async (resource: StudentResource) => {
      if (resource === 'results') throw new Error('Synthetic result list failure');
      return original(resource);
    };
    Object.assign(window, { __restoreStudentResultsE2E: () => { studentPortalService.getResources = original; } });
  });
  await navigateTo(page, 'STUDENT', 'My Results');
  await expect(errorState(page)).toContainText('Synthetic result list failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreStudentResultsE2E?: () => void }).__restoreStudentResultsE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again', exact: true }).click();
  await ready(page);
  await rows(page, BASE_ROWS);
});
test('shows report card loader independently of list and renders on release', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getReportCard.bind(studentPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    studentPortalService.getReportCard = async () => { await gate; return original(); };
    Object.assign(window, { __releaseStudentReportE2E: () => { studentPortalService.getReportCard = original; release(); } });
  });
  await button(page, 'My Report Card').click();
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(reportTable(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentReportE2E?: () => void }).__releaseStudentReportE2E?.());
  await expect(reportTable(page)).toBeVisible();
  await reportRows(page, BASE_CARD);
});
test('shows report card failure, list remains available, and report recovers via Try Again', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getReportCard.bind(studentPortalService);
    studentPortalService.getReportCard = async () => { throw new Error('Synthetic report card failure'); };
    Object.assign(window, { __restoreStudentReportE2E: () => { studentPortalService.getReportCard = original; } });
  });
  await button(page, 'My Report Card').click();
  await expect(reportError(page)).toContainText('Synthetic report card failure');
  await expect(reportTable(page)).toHaveCount(0);
  await button(page, 'My Results').click();
  await ready(page);
  await rows(page, BASE_ROWS);
  await button(page, 'My Report Card').click();
  await expect(reportError(page)).toContainText('Synthetic report card failure');
  await page.evaluate(() => (window as Window & { __restoreStudentReportE2E?: () => void }).__restoreStudentReportE2E?.());
  await reportError(page).getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(reportTable(page)).toBeVisible();
  await reportRows(page, BASE_CARD);
});
test('supports mobile results, filters and report card without horizontal document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill('Node');
  await status(page).selectOption('FAIL');
  await rows(page, [BASE_ROWS[6]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await report(page);
  await totals(page, 505, 290, '57.43%', 'FAIL');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await dashboard(page, 6, '57.43%');
});
async function expectServiceDenied(page: Page) {
  const errors = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const errors = [];
    for (const operation of [() => studentPortalService.getResources('results'), () => studentPortalService.getReportCard()]) {
      try { await operation(); errors.push(null); }
      catch (e) { const err = e as { code: string; statusCode: number }; errors.push({ code: err.code, statusCode: err.statusCode }); }
    }
    return errors;
  });
  expect(errors).toEqual(Array(2).fill({ code: 'FORBIDDEN', statusCode: 403 }));
}
for (const state of ['INACTIVE', 'MISSING'] as const) {
  test('denies list and report for a linked student profile that is ' + state.toLowerCase(), async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { ...BASE_FIXTURE, studentState: state });
    await signIn(page, 'STUDENT');
    await navigateTo(page, 'STUDENT', 'My Results');
    await expect(errorState(page)).toContainText('No active student profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await button(page, 'My Report Card').click();
    await expect(reportError(page)).toContainText('No active student profile linked to this account.');
    await expect(reportTable(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}
test('redirects anonymous route access and rejects both direct student mock services', async ({ page }) => {
  await page.goto(ROUTES.STUDENT.RESULTS);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});
test('denies ADMIN access to student results route and both student mock services', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.RESULTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
test('denies TEACHER access to student results route and both student mock services', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.RESULTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
