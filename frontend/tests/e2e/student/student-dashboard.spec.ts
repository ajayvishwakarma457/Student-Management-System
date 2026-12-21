import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES, credentialsFor, type Role } from '../fixtures/test-data';
import { expectDashboard, expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import { logout } from '../utils/auth.helper';
import type { Course, Subject } from '../../../src/features/academic/types/academic.types';
import type { Enrollment } from '../../../src/features/enrollments/types/enrollment.types';
import type { Attendance, AttendanceStatus } from '../../../src/features/attendance/types/attendance.types';
import type { Exam, ExamStatus } from '../../../src/features/exams/types/exam.types';
import type { Result } from '../../../src/features/results/types/result.types';
import type { Student } from '../../../src/features/students/types/student.types';
import type { StudentDashboard } from '../../../src/features/student-portal/types/student-portal.types';

const STAMP = '2026-12-10T09:00:00Z';
const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const CS = 'Computer Science';
const WEB = 'Web Development';
const MATH = 'Mathematics';
const LABELS = {
  'Enrolled Courses': '2', 'Total Subjects': '4', 'Attendance': 'N/A',
  'Scheduled Exams': '0', 'Passed Exams': '0', 'Overall Percentage': 'N/A',
};
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const card = (page: Page, name: string) => heading(page, name).locator('../..');
const metric = (page: Page, name: string) =>
  page.getByText(name, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
const courses = (page: Page) => card(page, 'My Enrollments');
const exams = (page: Page) => card(page, 'Scheduled Examinations');
const performance = (page: Page) => card(page, 'Academic Performance');
const courseRow = (page: Page, name: string) => courses(page).getByText(name, { exact: true }).locator('../..');
const examRow = (page: Page, name: string) => exams(page).getByText(name, { exact: true }).locator('..');
const errorState = (page: Page) => page.getByRole('alert').filter({ hasText: 'Unable to load student dashboard' });

async function ready(page: Page, name = RAHUL) {
  await expectPath(page, ROUTES.STUDENT.DASHBOARD);
  await expect(heading(page, 'Welcome, ' + name)).toBeVisible();
  await expect(courses(page)).toBeVisible();
  await expect(exams(page)).toBeVisible();
  await expect(performance(page)).toBeVisible();
}
async function metrics(page: Page, overrides: Partial<Record<keyof typeof LABELS, string>> = {}) {
  for (const [label, value] of Object.entries({ ...LABELS, ...overrides })) {
    await expect(metric(page, label)).toHaveText(value);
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
async function dashboard(page: Page): Promise<StudentDashboard> {
  return page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    return studentPortalService.getDashboard();
  });
}

interface Fixture {
  coursePatches?: (Partial<Course> & Pick<Course, 'id'>)[];
  subjectPatches?: (Partial<Subject> & Pick<Subject, 'id'>)[];
  enrollmentPatches?: (Partial<Enrollment> & Pick<Enrollment, 'id'>)[];
  studentPatches?: (Partial<Student> & Pick<Student, 'id'>)[];
  extraSubjects?: Subject[];
  extraEnrollments?: Enrollment[];
  attendance?: Attendance[];
  exams?: Exam[];
  results?: Result[];
  removeCourses?: string[];
  removeEnrollments?: string[];
  removeStudent?: boolean;
}
async function seed(page: Page, fixture: Fixture) {
  // Each browser context owns its synthetic repositories; no server/database writes.
  await page.evaluate(async input => {
    const academicPath = '/src/mocks/academic.repository.ts';
    const enrollmentPath = '/src/mocks/enrollment.repository.ts';
    const attendancePath = '/src/mocks/attendance.repository.ts';
    const examPath = '/src/mocks/exam.repository.ts';
    const resultPath = '/src/mocks/result.repository.ts';
    const studentPath = '/src/mocks/student.repository.ts';
    const { academicRepository } = await import(/* @vite-ignore */ academicPath);
    const { enrollmentRepository } = await import(/* @vite-ignore */ enrollmentPath);
    const { attendanceRepository } = await import(/* @vite-ignore */ attendancePath);
    const { examRepository } = await import(/* @vite-ignore */ examPath);
    const { resultRepository } = await import(/* @vite-ignore */ resultPath);
    const { studentRepository } = await import(/* @vite-ignore */ studentPath);
    const patch = <T extends { id: string }>(items: T[], patches: (Partial<T> & Pick<T, 'id'>)[]) => {
      for (const update of patches) {
        const target = items.find(item => item.id === update.id);
        if (!target) throw new Error('Missing fixture: ' + update.id);
        Object.assign(target, update);
      }
    };
    patch<Course>(academicRepository.courses, input.coursePatches ?? []);
    patch<Subject>(academicRepository.subjects, input.subjectPatches ?? []);
    patch<Enrollment>(enrollmentRepository.enrollments, input.enrollmentPatches ?? []);
    patch<Student>(studentRepository.students, input.studentPatches ?? []);
    academicRepository.subjects.push(...(input.extraSubjects ?? []));
    enrollmentRepository.enrollments.push(...(input.extraEnrollments ?? []));
    attendanceRepository.records.push(...(input.attendance ?? []));
    examRepository.exams.push(...(input.exams ?? []));
    resultRepository.results.push(...(input.results ?? []));
    academicRepository.courses = academicRepository.courses.filter((item: Course) => !input.removeCourses?.includes(item.id));
    enrollmentRepository.enrollments = enrollmentRepository.enrollments.filter((item: Enrollment) => !input.removeEnrollments?.includes(item.id));
    if (input.removeStudent) studentRepository.students = studentRepository.students.filter((item: Student) => item.id !== 'ST001');
  }, fixture);
}
async function openSeeded(page: Page, fixture: Fixture, name = RAHUL) {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, fixture);
  await signIn(page, 'STUDENT');
  await ready(page, name);
}
function enrollment(id: string, overrides: Partial<Enrollment> = {}): Enrollment {
  return { id, studentId: 'ST001', courseId: 'CR001', status: 'ACTIVE',
    enrollmentDate: '2026-12-01', notes: 'Synthetic private enrollment note',
    createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
function attendance(id: string, status: AttendanceStatus, overrides: Partial<Attendance> = {}): Attendance {
  return { id, studentId: 'ST001', enrollmentId: 'EN001', subjectId: 'SB001',
    date: '2026-12-10', status, remarks: 'Synthetic private attendance note',
    createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
function exam(id: string, status: ExamStatus, overrides: Partial<Exam> = {}): Exam {
  return { id, name: id, courseId: 'CR001', subjectId: 'SB001', type: 'MIDTERM',
    examDate: '2026-12-18', startTime: '10:00', duration: 60,
    totalMarks: 100, passingMarks: 40, description: 'Synthetic private exam description',
    status, createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
function result(id: string, overrides: Partial<Result> = {}): Result {
  return { id, studentId: 'ST001', enrollmentId: 'EN001', examId: 'COMPLETED-CS',
    marksObtained: 80, totalMarks: 100, passingMarks: 40, percentage: 80,
    grade: 'A', status: 'PASS', remarks: 'Synthetic private result note',
    createdAt: STAMP, updatedAt: STAMP, ...overrides };
}
const MATH_SUBJECT: Subject = {
  id: 'E2E-MATH', code: 'E2E-MATH', name: 'Applied Mathematics', courseId: 'CR003',
  credits: 3, description: '', status: 'ACTIVE', createdAt: STAMP, updatedAt: STAMP,
};
const COMPLETED = [
  exam('COMPLETED-CS', 'COMPLETED', { name: 'Data Structures Final' }),
  exam('COMPLETED-WEB', 'COMPLETED', { name: 'React Practical', courseId: 'CR002', subjectId: 'SB003', totalMarks: 50, passingMarks: 20 }),
];
const SCORES = [
  result('OWN-CS'),
  result('OWN-WEB', { examId: 'COMPLETED-WEB', enrollmentId: 'EN002', marksObtained: 15,
    totalMarks: 50, passingMarks: 20, percentage: 30, grade: 'F', status: 'FAIL' }),
];

test('renders Rahul’s real mock sign-in, six metrics and all three dashboard sections', async ({ studentPage: page }) => {
  await ready(page);
  await metrics(page);
  await expect(page.getByText('View your academic progress.', { exact: true })).toBeVisible();
  await expect(page.getByText('Development preview — synthetic data only.', { exact: true })).toBeVisible();
  await expect(heading(page, 'Welcome, Priya Patel')).toHaveCount(0);
  expect(await dashboard(page)).toMatchObject({ studentId: 'ST001', studentName: RAHUL });
});

test('shows exactly the owned default enrollment cards, subject counts, statuses and empty sections', async ({ studentPage: page }) => {
  await ready(page);
  for (const name of [CS, WEB]) {
    const row = courseRow(page, name);
    await expect(row).toContainText('2 subjects');
    await expect(row.getByText('ACTIVE', { exact: true })).toBeVisible();
    await expect(row).not.toContainText('Regular enrollment.');
  }
  await expect(courses(page).getByText(MATH, { exact: true })).toHaveCount(0);
  await expect(exams(page).getByText('No scheduled examinations.', { exact: true })).toBeVisible();
  await expect(performance(page).getByText('No examination results available.', { exact: true })).toBeVisible();
  await expect(performance(page).locator('.recharts-wrapper')).toHaveCount(0);
  expect((await dashboard(page)).courses.map(row => row.id)).toEqual(['EN001', 'EN002']);
});

test('uses the linked student’s current name instead of the demo account display name', async ({ page }) => {
  await openSeeded(page, { studentPatches: [{ id: 'ST001', firstName: 'Updated', lastName: 'Student' }] }, 'Updated Student');
  await expect(heading(page, 'Welcome, Rahul Sharma')).toHaveCount(0);
});

test('counts unique active course IDs while retaining individual enrollment records', async ({ page }) => {
  await openSeeded(page, { extraEnrollments: [enrollment('DUPLICATE', { enrollmentDate: '2026-12-02' })] });
  await metrics(page);
  await expect(courses(page).getByText(CS, { exact: true })).toHaveCount(2);
  expect((await dashboard(page)).courses.map(row => row.id)).toEqual(['EN001', 'EN002', 'DUPLICATE']);
});

test('excludes other students’ enrollments and subjects from totals and cards', async ({ page }) => {
  await openSeeded(page, { extraSubjects: [MATH_SUBJECT], extraEnrollments: [enrollment('OTHER-MATH', { courseId: 'CR003', studentId: 'ST002' })] });
  await metrics(page);
  await expect(courses(page).getByText(MATH, { exact: true })).toHaveCount(0);
});

test('adds a newly enrolled course and its subjects to the dashboard totals', async ({ page }) => {
  await openSeeded(page, { extraSubjects: [MATH_SUBJECT], extraEnrollments: [enrollment('OWN-MATH', { courseId: 'CR003' })] });
  await metrics(page, { 'Enrolled Courses': '3', 'Total Subjects': '5' });
  await expect(courseRow(page, MATH)).toContainText('1 subjects');
  await expect(courseRow(page, MATH).getByText('ACTIVE', { exact: true })).toBeVisible();
});

test('keeps completed and cancelled enrollment cards but excludes their courses from active metrics', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [{ id: 'EN001', status: 'COMPLETED' }, { id: 'EN002', status: 'CANCELLED' }] });
  await metrics(page, { 'Enrolled Courses': '0', 'Total Subjects': '0' });
  await expect(courseRow(page, CS).getByText('COMPLETED', { exact: true })).toBeVisible();
  await expect(courseRow(page, WEB).getByText('CANCELLED', { exact: true })).toBeVisible();
});

test('shows all empty states with no student enrollments', async ({ page }) => {
  await openSeeded(page, { removeEnrollments: ['EN001', 'EN002'], exams: [exam('Not enrolled', 'SCHEDULED')], attendance: [attendance('ORPHAN', 'PRESENT')], results: SCORES });
  await metrics(page, { 'Enrolled Courses': '0', 'Total Subjects': '0' });
  await expect(courses(page).getByText('No enrollments available.', { exact: true })).toBeVisible();
  await expect(exams(page).getByText('No scheduled examinations.', { exact: true })).toBeVisible();
  await expect(performance(page).getByText('No examination results available.', { exact: true })).toBeVisible();
});

test('counts inactive course and subject records when the corresponding enrollment remains active', async ({ page }) => {
  await openSeeded(page, { coursePatches: [{ id: 'CR002', status: 'INACTIVE' }], subjectPatches: [{ id: 'SB003', status: 'INACTIVE' }] });
  await metrics(page);
  await expect(courseRow(page, WEB).getByText('ACTIVE', { exact: true })).toBeVisible();
});

test('shows the current unavailable-course fallback for a missing catalog record', async ({ page }) => {
  await openSeeded(page, { removeCourses: ['CR002'] });
  await metrics(page, { 'Enrolled Courses': '1' });
  await expect(courseRow(page, 'Unavailable course')).toContainText('2 subjects');
  await expect(courseRow(page, 'Unavailable course').getByText('ACTIVE', { exact: true })).toBeVisible();
});

test('counts present and late, excludes excused, rounds attendance to two decimals', async ({ page }) => {
  await openSeeded(page, { attendance: [
    attendance('P', 'PRESENT'), attendance('L', 'LATE', { enrollmentId: 'EN002', subjectId: 'SB003' }),
    attendance('A', 'ABSENT', { date: '2026-12-11' }), attendance('X', 'EXCUSED', { date: '2026-12-12' }),
  ] });
  await metrics(page, { 'Attendance': '66.67%' });
  expect((await dashboard(page)).statistics).toMatchObject({ totalAttendance: 4, attendancePercentage: 66.67 });
});

for (const [name, records, rate] of [
  ['all absent', [attendance('A', 'ABSENT')], '0%'],
  ['late only', [attendance('L', 'LATE')], '100%'],
  ['all attended', [attendance('P', 'PRESENT'), attendance('L', 'LATE', { date: '2026-12-11' })], '100%'],
  ['all excused', [attendance('X', 'EXCUSED')], 'N/A'],
] as const) {
  test(`attendance handles ${name}`, async ({ page }) => {
    await openSeeded(page, { attendance: [...records] });
    await metrics(page, { 'Attendance': rate });
    expect((await dashboard(page)).statistics.totalAttendance).toBe(records.length);
  });
}

test('excludes other students, foreign enrollment IDs and broken attendance relationships', async ({ page }) => {
  await openSeeded(page, { attendance: [
    attendance('VALID', 'PRESENT'),
    attendance('OTHER', 'ABSENT', { studentId: 'ST002', enrollmentId: 'EN003' }),
    attendance('WRONG-STUDENT', 'ABSENT', { studentId: 'ST002' }),
    attendance('FOREIGN-EN', 'ABSENT', { enrollmentId: 'EN003' }),
    attendance('MISMATCH', 'ABSENT', { subjectId: 'SB003' }),
    attendance('NO-EN', 'ABSENT', { enrollmentId: 'missing' }),
    attendance('NO-SB', 'ABSENT', { subjectId: 'missing' }),
  ] });
  await metrics(page, { 'Attendance': '100%' });
  expect((await dashboard(page)).statistics.totalAttendance).toBe(1);
});

test('counts historical attendance for completed and cancelled student enrollments', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [{ id: 'EN001', status: 'COMPLETED' }, { id: 'EN002', status: 'CANCELLED' }],
    attendance: [attendance('HISTORY-1', 'PRESENT'), attendance('HISTORY-2', 'ABSENT', { enrollmentId: 'EN002', subjectId: 'SB003' })] });
  await metrics(page, { 'Enrolled Courses': '0', 'Total Subjects': '0', 'Attendance': '50%' });
  expect((await dashboard(page)).statistics.totalAttendance).toBe(2);
});

test('lists owned scheduled exams with subject, date and IST time while excluding other statuses', async ({ page }) => {
  await openSeeded(page, { exams: [
    exam('Owned CS Schedule', 'SCHEDULED'), exam('Owned Web Schedule', 'SCHEDULED', { courseId: 'CR002', subjectId: 'SB003', startTime: '14:30' }),
    exam('Completed not scheduled', 'COMPLETED'), exam('Ongoing not scheduled', 'ONGOING'), exam('Cancelled not scheduled', 'CANCELLED'),
  ] });
  await metrics(page, { 'Scheduled Exams': '2' });
  await expect(examRow(page, 'Owned CS Schedule')).toContainText('Data Structures');
  await expect(examRow(page, 'Owned CS Schedule')).toContainText('2026-12-18 · 10:00 IST');
  await expect(examRow(page, 'Owned Web Schedule')).toContainText('React.js');
  await expect(examRow(page, 'Owned Web Schedule')).toContainText('2026-12-18 · 14:30 IST');
  for (const hidden of ['Completed not scheduled', 'Ongoing not scheduled', 'Cancelled not scheduled']) {
    await expect(exams(page).getByText(hidden, { exact: true })).toHaveCount(0);
  }
  expect((await dashboard(page)).exams.map(row => row.name)).toEqual(['Owned CS Schedule', 'Owned Web Schedule']);
});

test('filters foreign courses, missing subjects and mismatched exam-course relationships', async ({ page }) => {
  await openSeeded(page, { extraSubjects: [MATH_SUBJECT], exams: [
    exam('Allowed', 'SCHEDULED'),
    exam('Foreign', 'SCHEDULED', { courseId: 'CR003', subjectId: MATH_SUBJECT.id }),
    exam('Mismatched', 'SCHEDULED', { subjectId: 'SB003' }),
    exam('Missing subject', 'SCHEDULED', { subjectId: 'missing' }),
  ] });
  await metrics(page, { 'Scheduled Exams': '1' });
  await expect(examRow(page, 'Allowed')).toBeVisible();
  for (const hidden of ['Foreign', 'Mismatched', 'Missing subject']) await expect(exams(page).getByText(hidden, { exact: true })).toHaveCount(0);
});

test('honors enrollment date boundary and retains stored SCHEDULED status independently of current time', async ({ page }) => {
  await openSeeded(page, { exams: [
    exam('Before enrollment', 'SCHEDULED', { examDate: '2026-11-30' }),
    exam('On enrollment', 'SCHEDULED', { examDate: '2026-12-01' }),
    exam('After enrollment', 'SCHEDULED', { examDate: '2026-12-02' }),
  ] });
  await metrics(page, { 'Scheduled Exams': '2' });
  await expect(exams(page).getByText('Before enrollment', { exact: true })).toHaveCount(0);
  await expect(examRow(page, 'On enrollment')).toBeVisible();
  await expect(examRow(page, 'After enrollment')).toBeVisible();
});

test('excludes schedules for completed and cancelled enrollment records', async ({ page }) => {
  await openSeeded(page, { enrollmentPatches: [{ id: 'EN001', status: 'COMPLETED' }, { id: 'EN002', status: 'CANCELLED' }],
    exams: [exam('Past enrollment', 'SCHEDULED'), exam('Cancelled enrollment', 'SCHEDULED', { courseId: 'CR002', subjectId: 'SB003' })] });
  await metrics(page, { 'Enrolled Courses': '0', 'Total Subjects': '0' });
  await expect(exams(page).getByText('No scheduled examinations.', { exact: true })).toBeVisible();
});

test('calculates weighted overall percentage, passed count and displayed performance chart', async ({ page }) => {
  await openSeeded(page, { exams: COMPLETED, results: SCORES });
  await metrics(page, { 'Passed Exams': '1', 'Overall Percentage': '63.33%' });
  await expect(performance(page).getByText('No examination results available.', { exact: true })).toHaveCount(0);
  const chart = performance(page).locator('.recharts-wrapper');
  await expect(chart).toBeVisible();
  await expect(chart.getByText('Exam 1', { exact: true })).toBeVisible();
  await expect(chart.getByText('Exam 2', { exact: true })).toBeVisible();
  await expect(chart.locator('.recharts-bar-rectangle')).toHaveCount(2);
  const data = await dashboard(page);
  expect(data.statistics).toMatchObject({ totalResults: 2, passedExams: 1, failedExams: 1, overallPercentage: 63.33 });
  expect(data.performance).toEqual([{ name: 'Exam 1', percentage: 80 }, { name: 'Exam 2', percentage: 30 }]);
});

for (const [label, score, percent, passed] of [
  ['zero marks', result('ZERO', { marksObtained: 0, percentage: 0, grade: 'F', status: 'FAIL' }), '0%', '0'],
  ['full marks', result('FULL', { marksObtained: 100, percentage: 100, grade: 'A+' }), '100%', '1'],
  ['exact pass threshold', result('THRESHOLD', { marksObtained: 40, percentage: 40, grade: 'D' }), '40%', '1'],
] as const) {
  test(`result statistics handle ${label}`, async ({ page }) => {
    await openSeeded(page, { exams: COMPLETED, results: [score] });
    await metrics(page, { 'Passed Exams': passed, 'Overall Percentage': percent });
    expect((await dashboard(page)).performance).toEqual([{ name: 'Exam 1', percentage: score.percentage }]);
  });
}

test('excludes foreign results and broken student/enrollment/exam/course links', async ({ page }) => {
  await openSeeded(page, { exams: COMPLETED, results: [
    SCORES[0], SCORES[1],
    result('OTHER', { studentId: 'ST002', enrollmentId: 'EN003', marksObtained: 100, percentage: 100, grade: 'A+' }),
    result('WRONG-STUDENT', { studentId: 'ST002' }),
    result('FOREIGN-EN', { enrollmentId: 'EN003' }),
    result('MISMATCH', { enrollmentId: 'EN002' }),
    result('NO-EN', { enrollmentId: 'missing' }),
    result('NO-EXAM', { examId: 'missing' }),
  ] });
  await metrics(page, { 'Passed Exams': '1', 'Overall Percentage': '63.33%' });
  expect((await dashboard(page)).statistics.totalResults).toBe(2);
  expect((await dashboard(page)).performance).toHaveLength(2);
});

test('retains historical scores for completed and cancelled enrollments', async ({ page }) => {
  await openSeeded(page, { exams: COMPLETED, results: SCORES,
    enrollmentPatches: [{ id: 'EN001', status: 'COMPLETED' }, { id: 'EN002', status: 'CANCELLED' }] });
  await metrics(page, { 'Enrolled Courses': '0', 'Total Subjects': '0', 'Passed Exams': '1', 'Overall Percentage': '63.33%' });
  expect((await dashboard(page)).performance).toHaveLength(2);
});

test('keeps private mock details out of dashboard content and returns detached summary objects', async ({ page }) => {
  await openSeeded(page, { exams: [...COMPLETED, exam('Schedule', 'SCHEDULED')], attendance: [attendance('P', 'PRESENT')], results: SCORES });
  for (const hidden of ['Synthetic private attendance note', 'Synthetic private exam description', 'Synthetic private result note', 'ROLL002', 'priya@example.com']) {
    await expect(page.getByText(hidden, { exact: true })).toHaveCount(0);
  }
  const data = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const first: StudentDashboard = await studentPortalService.getDashboard();
    first.courses[0].name = 'Mutated summary';
    first.exams[0].name = 'Mutated exam';
    first.performance[0].percentage = -900;
    first.statistics.totalCourses = -900;
    return studentPortalService.getDashboard();
  });
  expect(data.courses[0].name).toBe(CS);
  expect(data.exams[0].name).toBe('Schedule');
  expect(data.performance[0].percentage).toBe(80);
  expect(data.statistics.totalCourses).toBe(2);
  await metrics(page, { 'Attendance': '100%', 'Scheduled Exams': '1', 'Passed Exams': '1', 'Overall Percentage': '63.33%' });
});

// Profile navigation is intentionally tested in its dedicated module: the
// current router links /student/profile to the admin profile component.
for (const [label, target] of [
  ['My Courses', 'My Courses'], ['My Attendance', 'My Attendance'],
  ['My Exams', 'My Examinations'], ['My Results', 'My Results'],
] as const) {
  test(`opens ${label} via student navigation and returns to dashboard`, async ({ studentPage: page }) => {
    await ready(page);
    await navigateTo(page, 'STUDENT', label);
    await expect(heading(page, target)).toBeVisible();
    await navigateTo(page, 'STUDENT', 'Dashboard');
    await ready(page);
    await metrics(page);
  });
}

async function switchRole(page: Page, role: Role) {
  await logout(page);
  await signIn(page, role);
}
test('reflects an actual admin enrollment after student signs back in within the same SPA', async ({ studentPage: page }) => {
  await ready(page);
  await metrics(page);
  await switchRole(page, 'ADMIN');
  await navigateTo(page, 'ADMIN', 'Enrollments');
  await expect(heading(page, 'Enrollment Management')).toBeVisible();
  await button(page, 'Enroll Student').click();
  await expect(heading(page, 'Create Enrollment')).toBeVisible();
  await page.getByLabel('Select Student', { exact: true }).selectOption('ST001');
  await page.getByLabel('Select Course', { exact: true }).selectOption('CR003');
  await page.getByLabel('Enrollment Date', { exact: true }).fill('2026-12-01');
  await button(page, 'Create Enrollment').click();
  await expect(heading(page, 'Enrollment Details')).toBeVisible();
  await switchRole(page, 'STUDENT');
  await ready(page);
  await metrics(page, { 'Enrolled Courses': '3' });
  await expect(courseRow(page, MATH)).toContainText('0 subjects');
  await expect(courseRow(page, MATH).getByText('ACTIVE', { exact: true })).toBeVisible();
});

test('reflects actual admin-marked attendance without counting the classmate’s absence', async ({ studentPage: page }) => {
  await ready(page);
  await switchRole(page, 'ADMIN');
  await navigateTo(page, 'ADMIN', 'Attendance');
  await expect(heading(page, 'Attendance Management')).toBeVisible();
  await page.getByLabel('Course', { exact: true }).selectOption('CR001');
  await page.getByLabel('Subject', { exact: true }).selectOption('SB001');
  await page.getByLabel('Attendance Date', { exact: true }).fill('2026-12-01');
  await button(page, 'Load Students').click();
  await expect(page.getByRole('table', { name: 'Daily attendance' })).toBeVisible();
  await page.getByLabel('Attendance for ' + RAHUL, { exact: true }).selectOption('PRESENT');
  await page.getByLabel('Attendance for ' + PRIYA, { exact: true }).selectOption('ABSENT');
  await button(page, 'Save Attendance').click();
  for (const name of [RAHUL, PRIYA]) {
    const row = page.getByRole('table', { name: 'Daily attendance' }).getByRole('row')
      .filter({ has: page.getByText(name, { exact: true }) });
    await expect(row.getByRole('cell', { name: 'Saved', exact: true })).toBeVisible();
  }
  await expect(button(page, 'Save Attendance')).toBeDisabled();
  await switchRole(page, 'STUDENT');
  await ready(page);
  await metrics(page, { 'Attendance': '100%' });
  expect((await dashboard(page)).statistics.totalAttendance).toBe(1);
});

test('reflects actual admin-saved marks, without counting a classmate’s result', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await seed(page, { exams: COMPLETED });
  await signIn(page, 'ADMIN');
  await navigateTo(page, 'ADMIN', 'Results');
  await expect(heading(page, 'Result Management')).toBeVisible();
  await page.getByLabel('Select Completed Exam', { exact: true }).selectOption('COMPLETED-CS');
  await expect(page.getByRole('table', { name: 'Student examination results', exact: true })).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Marks for ' + RAHUL, exact: true }).fill('85');
  await page.getByRole('spinbutton', { name: 'Marks for ' + PRIYA, exact: true }).fill('35');
  await button(page, 'Save Results').click();
  await expect(page.getByText('Results saved successfully.', { exact: true }).first()).toBeVisible();
  await expect(button(page, 'Save Results')).toBeDisabled();
  await switchRole(page, 'STUDENT');
  await ready(page);
  await metrics(page, { 'Passed Exams': '1', 'Overall Percentage': '85%' });
  expect((await dashboard(page)).performance).toEqual([{ name: 'Exam 1', percentage: 85 }]);
});

test('shows initial loader and reveals data only after the actual dashboard mock query resolves', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getDashboard.bind(studentPortalService);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    studentPortalService.getDashboard = async () => { await gate; return original(); };
    Object.assign(window, { __releaseStudentDashboardE2E: () => {
      studentPortalService.getDashboard = original;
      release();
    } });
  });
  await signIn(page, 'STUDENT');
  await expect(page.getByRole('status').filter({ hasText: 'Loading page...' })).toBeVisible();
  await expect(heading(page, 'My Enrollments')).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __releaseStudentDashboardE2E?: () => void }).__releaseStudentDashboardE2E?.());
  await ready(page);
  await metrics(page);
});

test('shows initial service failure and recovers via the Try Again button', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
  await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    const original = studentPortalService.getDashboard.bind(studentPortalService);
    studentPortalService.getDashboard = async () => { throw new Error('Synthetic student dashboard failure'); };
    Object.assign(window, { __restoreStudentDashboardE2E: () => { studentPortalService.getDashboard = original; } });
  });
  await signIn(page, 'STUDENT');
  await expect(errorState(page)).toContainText('Synthetic student dashboard failure');
  await expect(heading(page, 'My Enrollments')).toHaveCount(0);
  await page.evaluate(() => (window as Window & { __restoreStudentDashboardE2E?: () => void }).__restoreStudentDashboardE2E?.());
  await errorState(page).getByRole('button', { name: 'Try Again', exact: true }).click();
  await ready(page);
  await metrics(page);
});

test('supports a 390px student dashboard and mobile navigation with no document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSeeded(page, { exams: COMPLETED, results: SCORES });
  await metrics(page, { 'Passed Exams': '1', 'Overall Percentage': '63.33%' });
  await expect(performance(page).locator('.recharts-wrapper')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await navigateTo(page, 'STUDENT', 'My Courses');
  await expect(heading(page, 'My Courses')).toBeVisible();
  await navigateTo(page, 'STUDENT', 'Dashboard');
  await ready(page);
});

async function expectServiceDenied(page: Page) {
  const error = await page.evaluate(async () => {
    const path = '/src/features/student-portal/services/student-portal.service.ts';
    const { studentPortalService } = await import(/* @vite-ignore */ path);
    try { await studentPortalService.getDashboard(); return null; }
    catch (e) {
      const error = e as { code: string; statusCode: number };
      return { code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ code: 'FORBIDDEN', statusCode: 403 });
}

for (const [label, fixture] of [
  ['inactive', { studentPatches: [{ id: 'ST001', status: 'INACTIVE' }] }],
  ['missing', { removeStudent: true }],
] as const) {
  test(`denies dashboard data for a ${label} linked student profile`, async ({ page }) => {
    await page.goto(ROUTES.LOGIN);
    await expectLoginPage(page);
    await seed(page, fixture as Fixture);
    await signIn(page, 'STUDENT');
    await expect(errorState(page)).toContainText('No active student profile linked to this account.');
    await expect(heading(page, 'My Enrollments')).toHaveCount(0);
    await expectServiceDenied(page);
  });
}
test('redirects anonymous access and rejects direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.STUDENT.DASHBOARD);
  await expectLoginPage(page);
  await expectServiceDenied(page);
});
test('denies ADMIN access to the student dashboard route and mock service', async ({ adminPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.DASHBOARD);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(heading(page, 'My Enrollments')).toHaveCount(0);
  await expectServiceDenied(page);
});
test('denies TEACHER access to the student dashboard route and mock service', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.STUDENT.DASHBOARD);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(heading(page, 'My Enrollments')).toHaveCount(0);
  await expectServiceDenied(page);
});
