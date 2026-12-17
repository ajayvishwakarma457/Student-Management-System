import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Exam, ExamInput, ExamStatus, ExamType } from '../../../src/features/exams/types/exam.types';
import type { TeacherResource } from '../../../src/features/teacher-portal/types/teacher-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'My Examinations', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'Search resources' });
const status = (page: Page) => page.getByRole('combobox', { name: 'Filter by status' });
const size = (page: Page) => page.getByRole('combobox', { name: 'Rows per page' });
const next = (page: Page) => page.getByRole('button', { name: 'Next page', exact: true });
const previous = (page: Page) => page.getByRole('button', { name: 'Previous page', exact: true });
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load exams' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function ready(page: Page) {
  await expectPath(page, ROUTES.TEACHER.EXAMS);
  await expect(heading(page, 'My Examinations')).toBeVisible();
  await expect(table(page)).toBeVisible();
}
async function openExams(page: Page) {
  await navigateTo(page, 'TEACHER', 'Exams');
  await ready(page);
}
async function range(page: Page, start: number, end: number, total: number) {
  await expect(page.getByRole('navigation', { name: 'Table pagination' }))
    .toContainText(`Showing ${start}–${end} of ${total} records`);
}
type ExamRow = [string, string, string, string];
const CS = 'Computer Science';
const WEB = 'Web Development';
const DAY = '2026-12-18';
const BEFORE = new Date('2026-12-17T00:00:00Z');
const DURING = new Date('2026-12-18T05:00:00Z');
const END = new Date('2026-12-18T06:30:00Z');
const makeRow = (name: string, course: string, date: string, startTime: string, status: ExamStatus): ExamRow =>
  [name, course, date + ' · ' + startTime + ' IST', status];
async function rows(page: Page, expected: ExamRow[]) {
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
  subjects?: Subject[];
  exams?: Exam[];
  teacherState?: 'INACTIVE' | 'MISSING';
}
async function seed(page: Page, fixture: Fixture) {
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const teacherPath = '/src/mocks/teacher.repository.ts';
    const examPath = '/src/mocks/exam.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { teacherRepository } = await import(/* @vite-ignore */ teacherPath);
    const { examRepository } = await import(/* @vite-ignore */ examPath);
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
    academicRepository.subjects.push(...(input.subjects ?? []));
    examRepository.exams.push(...(input.exams ?? []));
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
  await openExams(page);
}
const DEFAULT: ExamInput = {
  name: 'Synthetic Exam', courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM',
  examDate: DAY, startTime: '10:00', duration: 120, totalMarks: 100, passingMarks: 40,
  description: 'Synthetic private exam description',
};
function exam(id: string, status: ExamStatus, overrides: Partial<Exam> = {}): Exam {
  return { ...DEFAULT, id, name: id, status, createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const BASE = [
  exam('E2E-SCHEDULED', 'SCHEDULED', { name: 'Data Structures Midterm' }),
  exam('E2E-ONGOING', 'ONGOING', { name: 'React Practical', courseId: 'CR002', subjectId: 'SB003', type: 'PRACTICAL', startTime: '14:00' }),
  exam('E2E-COMPLETE', 'COMPLETED', { name: 'Algorithms Final', subjectId: 'SB002', type: 'FINAL', examDate: '2026-12-15', startTime: '09:00' }),
  exam('E2E-CANCELLED', 'CANCELLED', { name: 'Node Unit Test', courseId: 'CR002', subjectId: 'SB004', type: 'UNIT_TEST', examDate: '2026-12-20', startTime: '16:30' }),
  exam('E2E-SCHEDULED2', 'SCHEDULED', { name: 'React Midterm', courseId: 'CR002', subjectId: 'SB003', examDate: '2026-12-21' }),
  exam('E2E-COMPLETE2', 'COMPLETED', { name: 'Data Structures Final', type: 'FINAL', examDate: '2026-12-12', startTime: '11:30' }),
];
const BASE_ROWS = [
  makeRow('Data Structures Midterm', CS, DAY, '10:00', 'SCHEDULED'),
  makeRow('React Practical', WEB, DAY, '14:00', 'ONGOING'),
  makeRow('Algorithms Final', CS, '2026-12-15', '09:00', 'COMPLETED'),
  makeRow('Node Unit Test', WEB, '2026-12-20', '16:30', 'CANCELLED'),
  makeRow('React Midterm', WEB, '2026-12-21', '10:00', 'SCHEDULED'),
  makeRow('Data Structures Final', CS, '2026-12-12', '11:30', 'COMPLETED'),
];
const BASE_FIXTURE = { exams: BASE };
const STATUSES = ['SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED'] as const;
const TYPES: ExamType[] = ['MIDTERM','FINAL','UNIT_TEST','PRACTICAL'];
const FOREIGN_SUBJECT: Subject = { id: 'E2E-MATH', code: 'E2E-MATH', name: 'Foreign Mathematics', description: '', courseId: 'CR003',
  credits: 3, status: 'ACTIVE', createdAt: STAMP, updatedAt: STAMP };
const MANY = Array.from({ length: 30 }, (_, i) => exam(`E2E-MANY-${i+1}`,
  i < 20 ? 'SCHEDULED' : STATUSES[i%4], {
    name: `${i < 21 ? 'Foundation' : 'Advanced'} Exam ${String(i+1).padStart(2,'0')}`,
    examDate: `2027-01-${String(i+1).padStart(2,'0')}`,
    courseId: i % 2 === 0 ? 'CR001' : 'CR002', subjectId: i % 2 === 0 ? 'SB001' : 'SB003', type: TYPES[i%4],
  }));
const MANY_ROWS = MANY.map(e => makeRow(e.name, e.courseId === 'CR001' ? CS : WEB, e.examDate, e.startTime, e.status));
const ALL_ROWS = [...BASE_ROWS, ...MANY_ROWS];
const MANY_FIXTURE = { exams: [...BASE, ...MANY, exam('E2E-BAD', 'SCHEDULED', { subjectId: 'missing', name: 'Foundation Foreign' })] };

test('renders the empty examination page with correct headings and default controls', async ({ teacherPage: page }) => {
  await openExams(page);
  await expect(page.getByText('View examinations for your assigned courses.', { exact: true })).toBeVisible();
  await expect(page.getByText('Development preview — assigned resources only.', { exact: true })).toBeVisible();
  await expect(table(page).getByRole('columnheader')).toHaveText(['Exam Name', 'Course', 'Details', 'Status']);
  await expect(status(page)).toHaveValue('ALL');
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
  await expect(size(page)).toHaveValue('10');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('shows owned exams with all four statuses and accurate IST schedule labels', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await range(page, 1, 6, 6);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses', ...STATUSES]);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('shows exams across all four exam types without collapsing identical courses', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill(CS);
  await rows(page, [BASE_ROWS[0], BASE_ROWS[2], BASE_ROWS[5]]);
  await search(page).fill(WEB);
  await rows(page, [BASE_ROWS[1], BASE_ROWS[3], BASE_ROWS[4]]);
});

test('does not reinterpret stored exam status just because calendar time has passed', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-25T00:00:00Z'));
  await openSeeded(page, BASE_FIXTURE);
  await status(page).selectOption('SCHEDULED');
  await rows(page, [BASE_ROWS[0], BASE_ROWS[4]]);
  // Current dashboard also uses SCHEDULED status, not a wall-clock cutoff.
  await navigateTo(page, 'TEACHER', 'Dashboard');
  const card = heading(page, 'Scheduled Examinations').locator('../..');
  await expect(card.getByText(BASE[0].name, { exact: true })).toBeVisible();
  await expect(card.getByText(BASE[4].name, { exact: true })).toBeVisible();
  await expect(card.getByText(BASE[1].name, { exact: true })).toHaveCount(0);
});

test('excludes a correctly linked exam for another teacher even on direct name/course searches', async ({ page }) => {
  await openSeeded(page, { subjects: [FOREIGN_SUBJECT], exams: [
    ...BASE, exam('FOREIGN', 'SCHEDULED', { name: 'Foreign Mathematics Assessment', courseId: 'CR003', subjectId: FOREIGN_SUBJECT.id }),
  ] });
  await rows(page, BASE_ROWS);
  for (const term of ['Foreign Mathematics Assessment', 'Mathematics']) {
    await search(page).fill(term);
    await rows(page, []);
    await range(page, 0, 0, 0);
  }
});

for (const [label, invalid] of [
  ['unknown course', exam('BAD-COURSE', 'CANCELLED', { courseId: 'missing' })],
  ['unknown subject', exam('BAD-SUBJECT', 'CANCELLED', { subjectId: 'missing' })],
  ['different owned course and subject', exam('BAD-OWN', 'CANCELLED', { subjectId: 'SB003' })],
  ['foreign course and owned subject', exam('BAD-FOREIGN-COURSE', 'CANCELLED', { courseId: 'CR003' })],
  ['owned course and foreign subject', exam('BAD-FOREIGN-SUBJECT', 'CANCELLED', { subjectId: FOREIGN_SUBJECT.id })],
] as const) {
  test(`excludes invalid examination relationship: ${label}`, async ({ page }) => {
    await openSeeded(page, { subjects: [FOREIGN_SUBJECT], exams: [BASE[0], invalid] });
    await rows(page, [BASE_ROWS[0]]);
    await range(page, 1, 1, 1);
    await expect(status(page).getByRole('option')).toHaveText(['All Statuses', 'SCHEDULED']);
  });
}

test('shows current course names for existing examinations', async ({ page }) => {
  await openSeeded(page, { exams: [BASE[0]], coursePatches: [{ id: 'CR001', name: 'Updated Computing' }] });
  await rows(page, [makeRow(BASE[0].name, 'Updated Computing', DAY, '10:00', 'SCHEDULED')]);
  await search(page).fill('Updated Computing');
  await rows(page, [makeRow(BASE[0].name, 'Updated Computing', DAY, '10:00', 'SCHEDULED')]);
});

test('retains owned historical records for inactive assigned courses and subjects', async ({ page }) => {
  await openSeeded(page, { exams: BASE, coursePatches: [{ id: 'CR001', status: 'INACTIVE' }],
    subjectPatches: [{ id: 'SB001', status: 'INACTIVE' }] });
  await rows(page, BASE_ROWS);
});

test('excludes exams after course reassignment and preserves other owned courses', async ({ page }) => {
  await openSeeded(page, { exams: BASE, coursePatches: [{ id: 'CR001', teacherId: 'TCH002' }] });
  await rows(page, [BASE_ROWS[1], BASE_ROWS[3], BASE_ROWS[4]]);
  await range(page, 1, 3, 3);
});

test('shows an empty state when all courses are reassigned even when their exams remain', async ({ page }) => {
  await openSeeded(page, { exams: BASE, coursePatches: [{ id: 'CR001', teacherId: 'TCH002' }, { id: 'CR002', teacherId: 'TCH002' }] });
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(status(page).getByRole('option')).toHaveText(['All Statuses']);
});

for (const [label, term, expected] of [
  ['partial exam name', 'midterm', [BASE_ROWS[0], BASE_ROWS[4]]],
  ['trimmed mixed-case full name', '  rEAcT pRActICAL  ', [BASE_ROWS[1]]],
  ['course name', 'Computer Science', [BASE_ROWS[0], BASE_ROWS[2], BASE_ROWS[5]]],
  ['exam date', '2026-12-18', [BASE_ROWS[0], BASE_ROWS[1]]],
  ['start time', '10:00', [BASE_ROWS[0], BASE_ROWS[4]]],
  ['IST timezone label', 'IST', BASE_ROWS],
  ['whitespace-only search', '   ', BASE_ROWS],
] as const) {
  test(`search supports ${label}`, async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    await search(page).fill(term);
    await rows(page, [...expected]);
    await range(page, 1, expected.length, expected.length);
  });
}

for (const value of STATUSES) {
  test(`filters ${value} exams and restores all records`, async ({ page }) => {
    await openSeeded(page, BASE_FIXTURE);
    const expected = BASE_ROWS.filter(r => r[3] === value);
    await status(page).selectOption(value);
    await rows(page, expected);
    await range(page, 1, expected.length, expected.length);
    await status(page).selectOption('ALL');
    await rows(page, BASE_ROWS);
  });
}

test('combines course search and status filters and recovers from an empty intersection', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  await search(page).fill(CS);
  await status(page).selectOption('ONGOING');
  await rows(page, []);
  await range(page, 0, 0, 0);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  await status(page).selectOption('COMPLETED');
  await rows(page, [BASE_ROWS[2], BASE_ROWS[5]]);
  await search(page).clear();
  await rows(page, [BASE_ROWS[2], BASE_ROWS[5]]);
  await status(page).selectOption('ALL');
  await rows(page, BASE_ROWS);
});

test('does not include hidden fields in summary search or display', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  for (const term of ['Synthetic private exam description', 'SB001', 'E2E-SCHEDULED', '100 marks', '120 minutes']) {
    await expect(table(page).getByText(term, { exact: false })).toHaveCount(0);
    await search(page).fill(term);
    await rows(page, []);
  }
  await search(page).clear();
  await rows(page, BASE_ROWS);
});

test('traverses 36 permitted examinations exactly once across pages and navigates backward', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  for (let index = 0; index < 4; index++) {
    const start = index * 10;
    await rows(page, ALL_ROWS.slice(start, start + 10));
    await range(page, start + 1, Math.min(start + 10, 36), 36);
    if (index < 3) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await previous(page).click();
  await rows(page, ALL_ROWS.slice(20,30));
  await range(page, 21,30,36);
});

test('supports every page size and resets page when size changes', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await expect(size(page).getByRole('option')).toHaveText(['10 rows','25 rows','50 rows','100 rows']);
  await next(page).click();
  await next(page).click();
  await size(page).selectOption('25');
  await rows(page, ALL_ROWS.slice(0,25));
  await range(page, 1,25,36);
  await next(page).click();
  await rows(page, ALL_ROWS.slice(25));
  await range(page,26,36,36);
  for (const limit of ['50','100']) {
    await size(page).selectOption(limit);
    await rows(page, ALL_ROWS);
    await range(page,1,36,36);
    await expect(next(page)).toBeDisabled();
  }
  await size(page).selectOption('10');
  await rows(page, ALL_ROWS.slice(0,10));
});

test('resets pagination when search still matches multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await search(page).fill('Foundation');
  await rows(page, MANY_ROWS.slice(0,10));
  await range(page,1,10,21);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page,MANY_ROWS.slice(10,20));
  await search(page).clear();
  await rows(page,ALL_ROWS.slice(0,10));
});

test('resets pagination when status still matches multiple pages', async ({ page }) => {
  await openSeeded(page, MANY_FIXTURE);
  await next(page).click();
  await next(page).click();
  await status(page).selectOption('SCHEDULED');
  const filtered = ALL_ROWS.filter(r => r[3] === 'SCHEDULED');
  await rows(page,filtered.slice(0,10));
  await range(page,1,10,filtered.length);
  await expect(previous(page)).toBeDisabled();
  await next(page).click();
  await rows(page,filtered.slice(10,20));
  await status(page).selectOption('ALL');
  await rows(page,ALL_ROWS.slice(0,10));
});

test('exam list is read-only and filtering leaves the exam repository unchanged', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const snapshot = () => page.evaluate(async () => {
    const path = '/src/mocks/exam.repository.ts';
    const { examRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(examRepository.exams);
  });
  const before = await snapshot();
  await expect(table(page).getByRole('button')).toHaveCount(0);
  await expect(table(page).getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /create exam|edit exam|delete exam|start exam|complete exam|cancel exam/i })).toHaveCount(0);
  await status(page).selectOption('ONGOING');
  await rows(page,[BASE_ROWS[1]]);
  await navigateTo(page,'TEACHER','Dashboard');
  await openExams(page);
  await rows(page,BASE_ROWS);
  expect(await snapshot()).toEqual(before);
});

test('mock service returns detached exam summaries without full admin exam details', async ({ page }) => {
  await openSeeded(page, BASE_FIXTURE);
  const data = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const first = await teacherPortalService.getResources('exams');
    first[0].status = 'CANCELLED';
    first.pop();
    return teacherPortalService.getResources('exams');
  });
  expect(data).toEqual(BASE_ROWS.map(([name,course,description,status],i) => ({
    id: BASE[i].id,name,course,description,status,
  })));
  await rows(page,BASE_ROWS);
});

test('teacher cannot invoke admin-only exam creation, status changes or deletion directly', async ({ page }) => {
  await openSeeded(page,{exams:[BASE[0]]});
  const result = await page.evaluate(async (input: ExamInput) => {
    const path = '/src/features/exams/services/exam.service.ts';
    const repositoryPath = '/src/mocks/exam.repository.ts';
    const { examService } = await import(/* @vite-ignore */ path);
    const { examRepository } = await import(/* @vite-ignore */ repositoryPath);
    const before = structuredClone(examRepository.exams);
    const errors = [];
    for (const operation of [
      () => examService.createExam(input),
      () => examService.updateStatus('E2E-SCHEDULED','CANCELLED'),
      () => examService.deleteExam('E2E-SCHEDULED'),
    ]) {
      try { await operation(); errors.push(null); }
      catch(e) { const error = e as { code: string; statusCode: number }; errors.push({code:error.code,statusCode:error.statusCode}); }
    }
    return {before,after:examRepository.exams,errors};
  }, DEFAULT);
  expect(result.errors).toEqual(Array(3).fill({code:'FORBIDDEN',statusCode:403}));
  expect(result.after).toEqual(result.before);
  await rows(page,[BASE_ROWS[0]]);
});

async function openAdminExams(page: Page, now: Date, fixture: Fixture = {}) {
  // Freeze browser time before sign-in so the mock session's expiry and the
  // application's IST exam validation use the same clock.
  await page.clock.setFixedTime(now);
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page,fixture);
  await signIn(page,'ADMIN');
  await navigateTo(page,'ADMIN','Exams');
  await expect(heading(page,'Exam Management')).toBeVisible();
  await expect(page.getByRole('table',{name:'Examination records',exact:true})).toBeVisible();
}
const field = (page: Page, label: string) => page.getByLabel(label,{exact:true});
const adminRow = (page: Page, name: string) => page.getByRole('table',{name:'Examination records',exact:true})
  .getByRole('row').filter({has:page.getByText(name,{exact:true})});
async function confirmAction(page: Page, name: string, action: string) {
  await adminRow(page,name).getByRole('button',{name:action,exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Confirm Exam Action',exact:true});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Confirm',exact:true}).click();
  await expect(dialog).toHaveCount(0);
}
async function teacherAfterAdmin(page: Page) {
  await logout(page);
  await signIn(page,'TEACHER');
  await expect(heading(page,'Welcome, Rajesh Sharma')).toBeVisible();
}
const metric = (page: Page, label: string) => page.getByText(label,{exact:true}).locator('..').locator('xpath=following-sibling::p[1]');
const schedule = (page: Page) => heading(page,'Scheduled Examinations').locator('../..');

test('displays an actual admin-created exam with matching course, IST time and dashboard schedule', async ({ page }) => {
  await openAdminExams(page,BEFORE);
  await button(page,'Create Exam').click();
  await expect(heading(page,'Create Exam')).toBeVisible();
  await field(page,'Course').selectOption('CR001');
  await field(page,'Subject').selectOption('SB001');
  await field(page,'Exam Type').selectOption('MIDTERM');
  await field(page,'Exam Name').fill('Teacher Shared Exam');
  await field(page,'Exam Date (IST)').fill(DAY);
  await field(page,'Start Time (IST)').fill('10:00');
  await field(page,'Duration (Minutes)').fill('120');
  await field(page,'Total Marks').fill('100');
  await field(page,'Passing Marks').fill('40');
  await field(page,'Description').fill('Synthetic cross-portal exam');
  await button(page,'Create Exam').click();
  await expect(heading(page,'Exam Details')).toBeVisible();
  await teacherAfterAdmin(page);
  await expect(metric(page,'Total Exams')).toHaveText('1');
  await expect(metric(page,'Scheduled Exams')).toHaveText('1');
  await expect(schedule(page).getByText('Teacher Shared Exam',{exact:true})).toBeVisible();
  await openExams(page);
  await rows(page,[makeRow('Teacher Shared Exam',CS,DAY,'10:00','SCHEDULED')]);
});

test('updates displayed exam name/date/time after actual admin editing', async ({ page }) => {
  await openAdminExams(page,BEFORE,{exams:[BASE[0]]});
  await adminRow(page,BASE[0].name).getByRole('button',{name:'Edit exam',exact:true}).click();
  await expect(heading(page,'Edit Exam')).toBeVisible();
  await field(page,'Exam Name').fill('Rescheduled Exam');
  await field(page,'Exam Date (IST)').fill('2026-12-19');
  await field(page,'Start Time (IST)').fill('13:30');
  await button(page,'Update Exam').click();
  await expect(heading(page,'Exam Details')).toBeVisible();
  await teacherAfterAdmin(page);
  await openExams(page);
  await rows(page,[makeRow('Rescheduled Exam',CS,'2026-12-19','13:30','SCHEDULED')]);
  await range(page,1,1,1);
});

for (const [action, initial, target, now] of [
  ['Cancel', 'SCHEDULED','CANCELLED', BEFORE],
  ['Start', 'SCHEDULED','ONGOING', DURING],
  ['Complete', 'ONGOING','COMPLETED', END],
] as const) {
  test(`reflects actual admin ${action.toLowerCase()} transition on teacher list and dashboard`, async ({ page }) => {
    await openAdminExams(page,now,{exams:[{...BASE[0],status:initial}]});
    await confirmAction(page,BASE[0].name,action);
    await expect(adminRow(page,BASE[0].name).getByRole('cell',{name:target,exact:true})).toBeVisible();
    await teacherAfterAdmin(page);
    await expect(metric(page,'Total Exams')).toHaveText('1');
    await expect(metric(page,'Scheduled Exams')).toHaveText('0');
    await expect(schedule(page).getByText('No scheduled examinations.',{exact:true})).toBeVisible();
    await openExams(page);
    await rows(page,[makeRow(BASE[0].name,CS,DAY,'10:00',target)]);
    await status(page).selectOption(target);
    await range(page,1,1,1);
  });
}

test('removes an actual admin-deleted scheduled exam from the teacher list and dashboard', async ({ page }) => {
  await openAdminExams(page,BEFORE,{exams:[BASE[0]]});
  await confirmAction(page,BASE[0].name,'Delete exam');
  await expect(heading(page,'No exams found.')).toBeVisible();
  await teacherAfterAdmin(page);
  await expect(metric(page,'Total Exams')).toHaveText('0');
  await expect(metric(page,'Scheduled Exams')).toHaveText('0');
  await openExams(page);
  await rows(page,[]);
  await range(page,0,0,0);
});

test('shows initial loading state until exam data resolves', async ({ teacherPage: page }) => {
  await seed(page, BASE_FIXTURE);
  await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    const original = teacherPortalService.getResources.bind(teacherPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    teacherPortalService.getResources = async (resource: TeacherResource) => {
      if (resource === 'exams') await gate;
      return original(resource);
    };
    Object.assign(window, { __releaseExamE2E: () => {
      teacherPortalService.getResources = original;
      release();
    } });
  });
  await navigateTo(page, 'TEACHER', 'Exams');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseExamE2E?: () => void }).__releaseExamE2E?.());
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
      if (resource === 'exams') throw new Error('Synthetic exam service failure');
      return original(resource);
    };
    Object.assign(window, { __restoreExamE2E: () => { teacherPortalService.getResources = original; } });
  });
  await navigateTo(page, 'TEACHER', 'Exams');
  await expect(errorState(page)).toContainText('Synthetic exam service failure');
  await expect(table(page)).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreExamE2E?: () => void }).__restoreExamE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again' }).click();
  await ready(page);
  await rows(page, BASE_ROWS);
});

test('supports navigation and search on a 390px mobile viewport without document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, BASE_FIXTURE);
  await rows(page, BASE_ROWS);
  await search(page).fill('Data Structures');
  await rows(page, [BASE_ROWS[0], BASE_ROWS[5]]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'TEACHER', 'Dashboard');
  await expect(heading(page, 'Welcome, Rajesh Sharma')).toBeVisible();
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/teacher-portal/services/teacher-portal.service.ts';
    const { teacherPortalService } = await import(/* @vite-ignore */ path);
    try { await teacherPortalService.getResources('exams'); return null; }
    catch (e) {
      const error = e as { code: string; statusCode: number };
      return { code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}

for (const state of ['INACTIVE', 'MISSING'] as const) {
  test(`denies exam data for a linked teacher profile that is ${state.toLowerCase()}`, async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, { teacherState: state });
    await signIn(page, 'TEACHER');
    await navigateTo(page, 'TEACHER', 'Exams');
    await expect(errorState(page)).toContainText('No active teacher profile linked to this account.');
    await expect(table(page)).toHaveCount(0);
    await expectServiceDenied(page);
  });
}

test('redirects anonymous route access and rejects direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.TEACHER.EXAMS);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});

test('denies ADMIN access to the teacher exam route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.EXAMS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});

test('denies STUDENT access to the teacher exam route and mock service', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.TEACHER.EXAMS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectServiceDenied(page);
});
