import { expect, type Page } from '@playwright/test';
import { NAVIGATION } from '../../../src/constants/navigation';
import type { Role } from '../fixtures/test-data';
import { expectPath } from './assertions.helper';

export async function navigateTo(page: Page, role: Role, label: string) {
  const item = NAVIGATION[role].flatMap(group => group.items).find(entry => entry.enabled && entry.label === label);
  if (!item) throw new Error(`Unknown navigation item for ${role}: ${label}`);
  const mobileMenu = page.getByRole('button', { name: 'Open navigation menu' });
  if (await mobileMenu.isVisible() && await mobileMenu.getAttribute('aria-expanded') !== 'true') {
    await mobileMenu.click();
  }
  const link = page.getByRole('navigation', { name: `${role} navigation`, exact: true }).getByRole('link', { name: label, exact: true });
  await expect(link).toBeVisible();
  await link.click();
  await expectPath(page, item.path);
}
