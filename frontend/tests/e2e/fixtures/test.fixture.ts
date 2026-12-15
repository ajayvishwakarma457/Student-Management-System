import { test as base, type Page } from '@playwright/test';
import { loginAs } from '../utils/auth.helper';

type PortalFixtures = { adminPage: Page; teacherPage: Page; studentPage: Page };
export const test = base.extend<PortalFixtures>({
  adminPage: async ({ page }, use) => {
    await loginAs(page, 'ADMIN');
    await use(page);
  },
  teacherPage: async ({ page }, use) => {
    await loginAs(page, 'TEACHER');
    await use(page);
  },
  studentPage: async ({ page }, use) => {
    await loginAs(page, 'STUDENT');
    await use(page);
  },
});
export { expect } from '@playwright/test';
