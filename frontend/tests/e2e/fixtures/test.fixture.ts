import { test as base, type Page } from '@playwright/test';
import { loginAs } from '../utils/auth.helper';

type PortalFixtures = {
  adminPage: Page;
  teacherPage: Page;
  studentPage: Page;
};

export const test = base.extend<PortalFixtures>({

  adminPage: async ({ page }, runFixture) => {
  await loginAs(page, 'ADMIN');
  await runFixture(page);
},

  teacherPage: async ({ page }, runFixture) => {
  await loginAs(page, 'TEACHER');
  await runFixture(page);
},

studentPage: async ({ page }, runFixture) => {
  await loginAs(page, 'STUDENT');
  await runFixture(page);
},
});

export { expect } from '@playwright/test';