import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES } from '../fixtures/test-data';
import { expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import type { Exam } from '../../../src/features/exams/types/exam.types';
import type { Result, BulkResultInput } from '../../../src/features/results/types/result.types';

const RAHUL = 'Rahul Sharma';
const PRIYA = 'Priya Patel';
const AMIT = 'Amit Verma';
const STAMP = '2026-12-10T09:00:00Z';
const EXAM: Exam = {
  id: 'E2E-RESULT-1', name: 'Data Structures E2E', courseId: 'CR001',
  subjectId: 'SB001', type: 'MIDTERM', examDate: '2026-12-10',
  startTime: '10:00', duration: 60, totalMarks: 100, passingMarks: 40,
  description: 'Synthetic result fixture', status: 'COMPLETED',
  createdAt: STAMP, updatedAt: STAMP,
};
const SECOND: Exam = {
  ...EXAM, id: 'E2E-RESULT-2', name: 'Algorithms E2E', subjectId: 'SB002',
  examDate: '2026-12-11', totalMarks: 50, passingMarks: 20,
};
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Student examination results', exact: true });
const row = (page: Page, name: string) => table(page).getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
const marks = (page: Page, name: string) => page.getByRole('spinbutton', { name: `Marks for ${name}`, exact: true });
const remarks = (page: Page, name: string) => page.getByRole('textbox', { name: `Remarks for ${name}`, exact: true });
const selectExam = (page: Page) => page.getByLabel('Select Completed Exam', { exact: true });
const save = (page: Page) => button(page, 'Save Results');
const summary = (page: Page, label: string) => page.locator('p').filter({ hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::p[1]');
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Delete Result', exact: true });

async function seedExams(page: Page, exams: Exam[]) {
  // Seed only prerequisites in the isolated browser's development repositories.
  await page.evaluate(async records => {
    const path = '/src/mocks/exam.repository.ts';
    const { examRepository } = await import(/* @vite-ignore */ path);
    examRepository.exams.push(...records);
  }, exams);
}
async function readResults(page: Page): Promise<Result[]> {
  return page.evaluate(async () => {
    const path = '/src/mocks/result.repository.ts';
    const { resultRepository } = await import(/* @vite-ignore */ path);
    return structuredClone(resultRepository.results);
  });
}
async function openResults(page: Page) {
  await navigateTo(page, 'ADMIN', 'Results');
  await expect(heading(page, 'Result Management')).toBeVisible();
  await expect(selectExam(page)).toBeVisible();
}
async function openEditor(page: Page, exam = EXAM, exams = [exam]) {
  await seedExams(page, exams);
  await openResults(page);
  await selectExam(page).selectOption(exam.id);
  await expect(table(page)).toBeVisible();
}
async function enter(page: Page, name: string, value: string, note?: string) {
  await marks(page, name).fill(value);
  if (note !== undefined) await remarks(page, name).fill(note);
}
async function saveDrafts(page: Page) {
  await save(page).click();
  await expect(page.getByText('Results saved successfully.', { exact: true }).first()).toBeVisible();
  // A prior success toast may still be visible; wait for the current drafts to clear.
  await expect(page.getByText(/^\d+ unsaved changes\.$/)).toHaveCount(0);
  await expect(save(page)).toBeDisabled();
}
async function openReport(page: Page, studentId = 'ST001', confirmSelection = true) {
  if (confirmSelection) page.once('dialog', d => d.accept());
  await button(page, 'Report Card').click();
  await page.getByLabel('Select Student', { exact: true }).selectOption(studentId);
  await expect(heading(page, 'Student Report Card')).toBeVisible();
}
async function switchExam(page: Page, id: string, accept = true) {
  page.once('dialog', d => accept ? d.accept() : d.dismiss());
  await selectExam(page).selectOption(id);
  await expect(selectExam(page)).toHaveValue(accept ? id : EXAM.id);
}
async function expectCalculation(page: Page, name: string, percent: string, grade: string, status: string) {
  for (const value of [percent, grade, status]) {
    await expect(row(page, name).getByRole('cell', { name: value, exact: true })).toBeVisible();
  }
}
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}

test('requires a completed exam before entering results', async ({ adminPage: page }) => {
  await openResults(page);
  await expect(page.getByText('Complete an examination before entering results.', { exact: true })).toBeVisible();
  await expect(selectExam(page).locator('option')).toHaveCount(1);
  await expect(table(page)).toHaveCount(0);
});

test('lists completed exams only', async ({ adminPage: page }) => {
  await seedExams(page, [EXAM, ...(['SCHEDULED', 'ONGOING', 'CANCELLED'] as const).map(status => ({ ...EXAM, id: status, name: status, status }))]);
  await openResults(page);
  await expect(selectExam(page).locator('option')).toHaveCount(2);
  await expect(selectExam(page).locator('option').last()).toHaveText(EXAM.name);
});

test.describe('Marks editor (development mocks)', () => {
  test.beforeEach(async ({ adminPage: page }) => {
    await openEditor(page);
  });

  test('shows eligible students, initial pending totals and disabled actions', async ({ adminPage: page }) => {
    await expect(marks(page, PRIYA)).toHaveValue('');
    await expect(marks(page, RAHUL)).toHaveValue('');
    await expect(marks(page, AMIT)).toHaveCount(0);
    await expect(summary(page, 'Students')).toHaveText('2');
    await expect(summary(page, 'Results Saved')).toHaveText('0');
    await expect(summary(page, 'Pending')).toHaveText('2');
    await expect(summary(page, 'Passing Marks')).toHaveText('40');
    await expect(row(page, RAHUL).getByText('New', { exact: true })).toBeVisible();
    await expect(row(page, RAHUL).getByRole('button', { name: 'Delete result' })).toBeDisabled();
    await expect(save(page)).toBeDisabled();
    await expect(button(page, 'Reset Changes')).toBeDisabled();
  });

  test('searches by case-insensitive name and roll number and clears search', async ({ adminPage: page }) => {
    const search = page.getByLabel('Search students');
    await search.fill('  rAhUl  ');
    await expect(row(page, RAHUL)).toBeVisible();
    await expect(row(page, PRIYA)).toHaveCount(0);
    await search.fill('roll002');
    await expect(row(page, PRIYA)).toBeVisible();
    await expect(row(page, RAHUL)).toHaveCount(0);
    await search.fill('not-an-eligible-student');
    await expect(heading(page, 'No eligible students found.')).toBeVisible();
    await search.clear();
    await expect(row(page, RAHUL)).toBeVisible();
    await expect(row(page, PRIYA)).toBeVisible();
  });

  for (const [value, grade, status] of [
    ['0', 'F', 'FAIL'], ['39', 'F', 'FAIL'], ['40', 'D', 'PASS'],
    ['49', 'D', 'PASS'], ['50', 'C', 'PASS'], ['59', 'C', 'PASS'],
    ['60', 'B', 'PASS'], ['69', 'B', 'PASS'], ['70', 'B+', 'PASS'],
    ['79', 'B+', 'PASS'], ['80', 'A', 'PASS'], ['89', 'A', 'PASS'],
    ['90', 'A+', 'PASS'], ['100', 'A+', 'PASS'],
  ]) {
    test(`calculates and persists ${value}/100 as ${grade} ${status}`, async ({ adminPage: page }) => {
      await enter(page, RAHUL, value);
      await expectCalculation(page, RAHUL, `${value}%`, grade, status);
      await expect(row(page, RAHUL).getByText('Unsaved', { exact: true })).toBeVisible();
      await saveDrafts(page);
      await expect(row(page, RAHUL).getByText('Saved', { exact: true })).toBeVisible();
      expect(await readResults(page)).toEqual([expect.objectContaining({
        studentId: 'ST001', examId: EXAM.id, enrollmentId: 'EN001',
        totalMarks: 100, passingMarks: 40, marksObtained: Number(value),
        percentage: Number(value), grade, status,
      })]);
    });
  }

  for (const [name, value] of [['negative', '-1'], ['over maximum', '101'], ['fractional', '42.5'], ['blank', '']]) {
    test(`rejects ${name} marks without creating results`, async ({ adminPage: page }) => {
      await enter(page, RAHUL, '75');
      await enter(page, RAHUL, value);
      await expect(page.getByRole('alert')).toHaveText('Enter valid marks between 0 and 100.');
      await expect(save(page)).toBeDisabled();
      expect(await readResults(page)).toEqual([]);
      await button(page, 'Reset Changes').click();
      await expect(marks(page, RAHUL)).toHaveValue('');
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }

  test('saves both drafts, even when search hides a changed row', async ({ adminPage: page }) => {
    await enter(page, RAHUL, '82', '  Good work  ');
    await enter(page, PRIYA, '35', 'Needs revision');
    await expect(page.getByText('2 unsaved changes.', { exact: true })).toBeVisible();
    await page.getByLabel('Search students').fill('Rahul');
    await saveDrafts(page);
    await expect(summary(page, 'Results Saved')).toHaveText('2');
    await expect(summary(page, 'Pending')).toHaveText('0');
    await page.getByLabel('Search students').clear();
    expect(await readResults(page)).toEqual(expect.arrayContaining([
      expect.objectContaining({ studentId: 'ST001', marksObtained: 82, remarks: 'Good work', enrollmentId: 'EN001' }),
      expect.objectContaining({ studentId: 'ST002', marksObtained: 35, remarks: 'Needs revision', enrollmentId: 'EN003', status: 'FAIL' }),
    ]));
    expect(await readResults(page)).toHaveLength(2);
    await expect(remarks(page, RAHUL)).toHaveValue('Good work');
  });

  test('updates a saved result without duplicating the student/exam pair', async ({ adminPage: page }) => {
    await enter(page, RAHUL, '39', 'First entry');
    await saveDrafts(page);
    const [original] = await readResults(page);
    await enter(page, RAHUL, '85', 'Corrected');
    await expect(row(page, RAHUL).getByRole('button', { name: 'Delete result' })).toBeDisabled();
    await saveDrafts(page);
    expect(await readResults(page)).toEqual([expect.objectContaining({
      id: original.id, createdAt: original.createdAt, marksObtained: 85,
      grade: 'A', status: 'PASS', remarks: 'Corrected',
    })]);
    await expect(summary(page, 'Results Saved')).toHaveText('1');
  });

  test('resets a saved-row draft without changing the persisted result', async ({ adminPage: page }) => {
    await enter(page, RAHUL, '72', 'Original');
    await saveDrafts(page);
    const previous = await readResults(page);
    await enter(page, RAHUL, '55', 'Unsaved');
    await button(page, 'Reset Changes').click();
    await expect(marks(page, RAHUL)).toHaveValue('72');
    await expect(remarks(page, RAHUL)).toHaveValue('Original');
    await expect(save(page)).toBeDisabled();
    expect(await readResults(page)).toEqual(previous);
  });

  test('limits remarks to 500 characters', async ({ adminPage: page }) => {
    await enter(page, RAHUL, '80', 'x'.repeat(501));
    await expect(remarks(page, RAHUL)).toHaveValue('x'.repeat(500));
    await saveDrafts(page);
    expect((await readResults(page))[0].remarks).toHaveLength(500);
  });

  test('cancels deletion, then confirms and restores pending status', async ({ adminPage: page }) => {
    await enter(page, RAHUL, '80');
    await saveDrafts(page);
    const record = await readResults(page);
    const remove = row(page, RAHUL).getByRole('button', { name: 'Delete result' });
    await remove.click();
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(await readResults(page)).toEqual(record);
    await remove.click();
    await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(marks(page, RAHUL)).toHaveValue('');
    await expect(summary(page, 'Results Saved')).toHaveText('0');
    await expect(summary(page, 'Pending')).toHaveText('2');
    expect(await readResults(page)).toEqual([]);
  });

  test('bulk save rolls back a staged update when a later student becomes ineligible', async ({ adminPage: page }) => {
    // Priya sorts before Rahul. The first record stages an edit; the second fails.
    await enter(page, PRIYA, '65', 'Original');
    await saveDrafts(page);
    const before = await readResults(page);
    await enter(page, PRIYA, '85', 'Staged update');
    await enter(page, RAHUL, '70');
    await page.evaluate(async () => {
      const path = '/src/mocks/enrollment.repository.ts';
      const { enrollmentRepository } = await import(/* @vite-ignore */ path);
      const enrollment = enrollmentRepository.enrollments.find((e: { id: string }) => e.id === 'EN001');
      if (!enrollment) throw new Error('Missing fixture enrollment');
      enrollment.status = 'CANCELLED';
    });
    await save(page).click();
    await expect(page.getByText('Student is not eligible for this exam.', { exact: true })).toBeVisible();
    expect(await readResults(page)).toEqual(before);
    await expect(page.getByText('2 unsaved changes.', { exact: true })).toBeVisible();
    await expect(save(page)).toBeEnabled();
  });
});

test('excludes students enrolled after the exam date', async ({ adminPage: page }) => {
  await openEditor(page, { ...EXAM, examDate: '2026-11-30' });
  await expect(heading(page, 'No eligible students found.')).toBeVisible();
  await expect(summary(page, 'Students')).toHaveText('0');
});

test('limits result rows to the selected course', async ({ adminPage: page }) => {
  await openEditor(page, { ...EXAM, courseId: 'CR002', subjectId: 'SB003' });
  await expect(marks(page, RAHUL)).toBeVisible();
  await expect(marks(page, PRIYA)).toHaveCount(0);
  await expect(summary(page, 'Students')).toHaveText('1');
});

test('honors a higher passing threshold even for an otherwise high grade', async ({ adminPage: page }) => {
  await openEditor(page, { ...EXAM, passingMarks: 80 });
  await enter(page, RAHUL, '79');
  await expectCalculation(page, RAHUL, '79%', 'F', 'FAIL');
  await enter(page, RAHUL, '80');
  await expectCalculation(page, RAHUL, '80%', 'A', 'PASS');
  await saveDrafts(page);
  expect((await readResults(page))[0]).toMatchObject({ passingMarks: 80, marksObtained: 80, status: 'PASS' });
});

test('rounds non-integer percentages to two decimals', async ({ adminPage: page }) => {
  await openEditor(page, { ...EXAM, totalMarks: 75, passingMarks: 30 });
  await enter(page, RAHUL, '49');
  await expectCalculation(page, RAHUL, '65.33%', 'B', 'PASS');
  await saveDrafts(page);
  expect((await readResults(page))[0].percentage).toBe(65.33);
});

test('cancels or accepts exam switching and isolates unsaved drafts', async ({ adminPage: page }) => {
  await openEditor(page, EXAM, [EXAM, SECOND]);
  await enter(page, RAHUL, '80', 'Discard me');
  await switchExam(page, SECOND.id, false);
  await expect(marks(page, RAHUL)).toHaveValue('80');
  await switchExam(page, SECOND.id);
  await expect(table(page).getByRole('columnheader', { name: 'Marks / 50' })).toBeVisible();
  await expect(marks(page, RAHUL)).toHaveValue('');
  await switchExam(page, EXAM.id);
  await expect(marks(page, RAHUL)).toHaveValue('');
  expect(await readResults(page)).toEqual([]);
});

test('shows an empty pending report when no result exists', async ({ adminPage: page }) => {
  await openResults(page);
  await openReport(page, 'ST003', false);
  await expect(page.locator('p').filter({ hasText: /^Amit Verma$/ })).toBeVisible();
  await expect(page.getByText('No results recorded.', { exact: true })).toBeVisible();
  await expect(summary(page, 'Total Marks')).toHaveText('0');
  await expect(summary(page, 'Obtained Marks')).toHaveText('0');
  await expect(summary(page, 'Percentage')).toHaveText('N/A');
  await expect(summary(page, 'Recorded Result Status')).toHaveText('PENDING');
  await expect(heading(page, 'Exam-wise Performance')).toHaveCount(0);
});

test('builds a weighted multi-exam report, sorted by exam date, scoped to the student', async ({ adminPage: page }) => {
  await openEditor(page, SECOND, [SECOND, EXAM]);
  await enter(page, RAHUL, '15');
  await saveDrafts(page);
  await switchExam(page, EXAM.id);
  await enter(page, RAHUL, '80');
  await enter(page, PRIYA, '90');
  await saveDrafts(page);
  await openReport(page);
  await expect(summary(page, 'Total Marks')).toHaveText('150');
  await expect(summary(page, 'Obtained Marks')).toHaveText('95');
  await expect(summary(page, 'Percentage')).toHaveText('63.33%');
  await expect(summary(page, 'Recorded Result Status')).toHaveText('FAIL');
  await expect(table(page).locator('tbody tr')).toHaveCount(2);
  await expect(table(page).locator('tbody tr').first()).toContainText(EXAM.name);
  await expect(row(page, EXAM.name)).toContainText('Data Structures');
  await expect(row(page, EXAM.name)).toContainText('80 / 100');
  await expect(row(page, SECOND.name)).toContainText('Algorithms');
  await expect(row(page, SECOND.name)).toContainText('15 / 50');
  await expect(heading(page, 'Exam-wise Performance')).toBeVisible();
  await expect(page.getByText('It is not a certified final transcript.', { exact: false })).toBeVisible();
  await page.getByLabel('Select Student', { exact: true }).selectOption('ST002');
  await expect(summary(page, 'Percentage')).toHaveText('90%');
  await expect(summary(page, 'Recorded Result Status')).toHaveText('PASS');
  await expect(table(page).locator('tbody tr')).toHaveCount(1);
  await expect(row(page, SECOND.name)).toHaveCount(0);
});

test('refreshes the report after result update and deletion', async ({ adminPage: page }) => {
  await openEditor(page);
  await enter(page, RAHUL, '55');
  await saveDrafts(page);
  await openReport(page);
  await expect(summary(page, 'Percentage')).toHaveText('55%');
  await button(page, 'Marks Entry').click();
  await enter(page, RAHUL, '25');
  await saveDrafts(page);
  await openReport(page);
  await expect(summary(page, 'Percentage')).toHaveText('25%');
  await expect(summary(page, 'Recorded Result Status')).toHaveText('FAIL');
  await button(page, 'Marks Entry').click();
  await row(page, RAHUL).getByRole('button', { name: 'Delete result' }).click();
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  await openReport(page);
  await expect(summary(page, 'Recorded Result Status')).toHaveText('PENDING');
  await expect(page.getByText('No results recorded.', { exact: true })).toBeVisible();
});

test('Print Report invokes the browser print action', async ({ adminPage: page }) => {
  await openResults(page);
  await openReport(page, 'ST001', false);
  // Intercept native print so CI does not open a system dialog.
  await page.evaluate(() => {
    window.print = () => document.documentElement.setAttribute('data-e2e-printed', 'true');
  });
  await button(page, 'Print Report').click();
  await expect(page.locator('html')).toHaveAttribute('data-e2e-printed', 'true');
});

// Direct mock-service check, clearly distinguished from UI interactions.
test('mock service rejects duplicate student records without committing', async ({ adminPage: page }) => {
  await seedExams(page, [EXAM]);
  const data: BulkResultInput = { examId: EXAM.id, records: [
    { studentId: 'ST001', marksObtained: 80, remarks: '' },
    { studentId: 'ST001', marksObtained: 90, remarks: '' },
  ] };
  const error = await page.evaluate(async input => {
    const path = '/src/features/results/services/result.service.ts';
    const { resultService } = await import(/* @vite-ignore */ path);
    try { await resultService.saveBulkResults(input); return ''; }
    catch (e) { return String(e); }
  }, data);
  expect(error).toContain('Duplicate student result.');
  expect(await readResults(page)).toEqual([]);
});

async function failOnce(page: Page, method: 'getOptions' | 'getResults' | 'getReportCard' | 'saveBulkResults' | 'deleteResult') {
  await page.evaluate(async name => {
    const path = '/src/features/results/services/result.service.ts';
    const { resultService } = await import(/* @vite-ignore */ path);
    const original = resultService[name].bind(resultService);
    resultService[name] = async () => {
      resultService[name] = original;
      throw new Error(`Synthetic ${name} failure`);
    };
  }, method);
}

test('recovers from unavailable result options', async ({ adminPage: page }) => {
  await failOnce(page, 'getOptions');
  await navigateTo(page, 'ADMIN', 'Results');
  const error = page.getByRole('alert').filter({ hasText: 'Result options unavailable' });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Try Again' }).click();
  await expect(heading(page, 'Result Management')).toBeVisible();
});

test('recovers from unavailable result rows', async ({ adminPage: page }) => {
  await seedExams(page, [EXAM]);
  await failOnce(page, 'getResults');
  await openResults(page);
  await selectExam(page).selectOption(EXAM.id);
  const error = page.getByRole('alert').filter({ hasText: 'Unable to load results' });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Try Again' }).click();
  await expect(marks(page, RAHUL)).toBeVisible();
});

test('recovers from unavailable report card', async ({ adminPage: page }) => {
  await failOnce(page, 'getReportCard');
  await openResults(page);
  await button(page, 'Report Card').click();
  await page.getByLabel('Select Student', { exact: true }).selectOption('ST001');
  const error = page.getByRole('alert').filter({ hasText: 'Report card unavailable' });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Try Again' }).click();
  await expect(heading(page, 'Student Report Card')).toBeVisible();
});

test('preserves unsaved input on mutation failure and allows retry', async ({ adminPage: page }) => {
  await openEditor(page);
  await enter(page, RAHUL, '84', 'Retry this');
  await failOnce(page, 'saveBulkResults');
  await save(page).click();
  await expect(page.getByText('Synthetic saveBulkResults failure', { exact: true })).toBeVisible();
  await expect(marks(page, RAHUL)).toHaveValue('84');
  await expect(remarks(page, RAHUL)).toHaveValue('Retry this');
  expect(await readResults(page)).toEqual([]);
  await saveDrafts(page);
  expect((await readResults(page))[0].marksObtained).toBe(84);
});

test('keeps saved results on deletion failure and supports retry', async ({ adminPage: page }) => {
  await openEditor(page);
  await enter(page, RAHUL, '84');
  await saveDrafts(page);
  const before = await readResults(page);
  await failOnce(page, 'deleteResult');
  await row(page, RAHUL).getByRole('button', { name: 'Delete result' }).click();
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog(page).getByRole('alert')).toHaveText('Operation failed. Please try again.');
  expect(await readResults(page)).toEqual(before);
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await readResults(page)).toEqual([]);
});

test('redirects anonymous access to admin results', async ({ page }) => {
  await page.goto(ROUTES.ADMIN.RESULTS);
  await expectLoginPage(page);
});

test('denies TEACHER access to admin results', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.RESULTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});

test('denies STUDENT access to admin results', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.RESULTS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
});
