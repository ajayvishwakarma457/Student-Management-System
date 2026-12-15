import { test, expect } from './fixtures/test.fixture';
import { ROUTES } from './fixtures/test-data';
import { expectDashboard, expectLoginPage } from './utils/assertions.helper';
import { logout } from './utils/auth.helper';
import { navigateTo } from './utils/navigation.helper';

test('anonymous browser displays login', async ({ page }) => {
  await page.goto(ROUTES.LOGIN);
  await expectLoginPage(page);
});
test('admin fixture authenticates', async ({ adminPage }) => {
  await expectDashboard(adminPage, 'ADMIN');
});
test('teacher fixture authenticates', async ({ teacherPage }) => {
  await expectDashboard(teacherPage, 'TEACHER');
});
test('student fixture authenticates', async ({ studentPage }) => {
  await expectDashboard(studentPage, 'STUDENT');
});
test('sidebar navigation preserves session', async ({ adminPage }) => {
  await navigateTo(adminPage, 'ADMIN', 'Users');
  await expect(adminPage.getByRole('button', { name: 'Open account menu' })).toBeVisible();
  await navigateTo(adminPage, 'ADMIN', 'Dashboard');
  await expectDashboard(adminPage, 'ADMIN');
});
test('logout clears session', async ({ studentPage }) => {
  await logout(studentPage);
  await studentPage.goto(ROUTES.STUDENT.DASHBOARD);
  await expectLoginPage(studentPage);
});
