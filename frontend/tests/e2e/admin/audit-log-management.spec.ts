import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { ROUTES } from '../fixtures/test-data';
import { expectLoginPage, expectPath } from '../utils/assertions.helper';
import { navigateTo } from '../utils/navigation.helper';
import type { AuditLog, AuditLogFilters } from '../../../src/features/audit-logs/types/audit-log.types';

const DEFAULT_IDS = ['AUD001', 'AUD002', 'AUD003', 'AUD004', 'AUD005', 'AUD006'];
const DEFAULT_FILTERS: AuditLogFilters = {
  search: '', severity: 'ALL', outcome: 'ALL', event: 'ALL',
  startDate: '', endDate: '', page: 1, limit: 10,
};
const BASE: AuditLog = {
  id: 'E2E-AUDIT', event: 'RESOURCE_UPDATED', actorId: 'synthetic-actor',
  actorName: 'Synthetic Actor', actorRole: 'ADMIN', resource: 'Synthetic Resource',
  resourceId: 'synthetic-resource', severity: 'INFO', outcome: 'SUCCESS',
  description: 'Synthetic audit event for browser testing.',
  createdAt: '2026-12-14T07:00:00.000Z',
};
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Security audit logs', exact: true });
const rows = (page: Page) => table(page).getByRole('row').filter({ has: page.getByRole('button', { name: /^View event / }) });
const row = (page: Page, id: string) => rows(page).filter({ has: button(page, `View event ${id}`) });
const pager = (page: Page) => page.getByRole('navigation', { name: 'Table pagination', exact: true });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Audit Log Details', exact: true });
const detail = (page: Page, label: string) =>
  dialog(page).locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd');

function statistic(page: Page, label: string) {
  // The label and icon share a wrapper; the actual count is its following sibling.
  return page.getByText(label, { exact: true }).locator('..').locator('xpath=following-sibling::p[1]');
}
async function expectStats(page: Page, total: number, successes: number, failures: number, critical: number) {
  for (const [label, value] of [
    ['Total Events', total], ['Successful Events', successes],
    ['Failed Events', failures], ['Critical Events', critical],
  ] as const) {
    await expect(statistic(page, label)).toHaveText(String(value));
  }
}
async function expectIds(page: Page, ids: string[]) {
  // Ordering matters. This also waits for the debounced search/query update.
  await expect(table(page).getByRole('button', { name: /^View event / })).toHaveCount(ids.length);
  await expect.poll(async () => rows(page).getByRole('button').evaluateAll(
    elements => elements.map(element => element.getAttribute('aria-label')?.replace('View event ', '')),
  )).toEqual(ids);
}
async function openAudit(page: Page) {
  await navigateTo(page, 'ADMIN', 'Audit Logs');
  await expect(heading(page, 'Security Audit Logs')).toBeVisible();
  await expect(table(page)).toBeVisible();
  await expect(pager(page)).toBeVisible();
}
async function addLogs(page: Page, records: AuditLog[]) {
  // Seed only in-memory synthetic events through the existing repository API.
  await page.evaluate(async logs => {
    const path = '/src/mocks/audit-log.repository.ts';
    const { auditLogRepository } = await import(/* @vite-ignore */ path);
    for (const log of logs) auditLogRepository.append(log);
  }, records);
}
async function readLogs(page: Page): Promise<AuditLog[]> {
  return page.evaluate(async () => {
    const path = '/src/mocks/audit-log.repository.ts';
    const { auditLogRepository } = await import(/* @vite-ignore */ path);
    return auditLogRepository.getAll();
  });
}
function manyLogs(count: number): AuditLog[] {
  return Array.from({ length: count }, (_, index) => {
    const sequence = index + 1;
    return {
      ...BASE, id: `E2E-PAGE-${String(sequence).padStart(3, '0')}`,
      description: `Synthetic page event ${sequence}`,
      createdAt: new Date(Date.parse(BASE.createdAt) + sequence * 60_000).toISOString(),
    };
  });
}
async function openDetails(page: Page, id: string) {
  await button(page, `View event ${id}`).click();
  await expect(dialog(page)).toBeVisible();
}
async function navigateWithinApp(page: Page, destination: string) {
  await page.evaluate(async path => {
    const modulePath = '/src/routes/router.tsx';
    const { router } = await import(/* @vite-ignore */ modulePath);
    await router.navigate(path);
  }, destination);
}

test.describe('Audit log list (development mocks)', () => {
  test.beforeEach(async ({ adminPage: page }) => {
    await openAudit(page);
  });

  test('shows six seeded records, newest first, and global summary totals', async ({ adminPage: page }) => {
    await expect(page.getByText('Development preview — synthetic audit events only.', { exact: true })).toBeVisible();
    await expectStats(page, 6, 4, 2, 1);
    await expectIds(page, DEFAULT_IDS);
    await expect(pager(page)).toContainText('Showing 1–6 of 6 records');
    await expect(button(page, 'Previous page')).toBeDisabled();
    await expect(button(page, 'Next page')).toBeDisabled();
    await expect(field(page, 'Rows per page')).toHaveValue('10');
    await expect(row(page, 'AUD001')).toContainText('Demo Admin');
    await expect(row(page, 'AUD001')).toContainText('Authentication');
    await expect(row(page, 'AUD004').getByRole('cell', { name: 'CRITICAL', exact: true })).toBeVisible();
    await expect(row(page, 'AUD004').getByRole('cell', { name: 'FAILURE', exact: true })).toBeVisible();
  });

  for (const [value, expected] of [
    ['  dEmO aDmIn  ', ['AUD001', 'AUD003', 'AUD005']],
    ['authENTICATION', ['AUD001', 'AUD002', 'AUD006']],
    ['role_changed', ['AUD005']],
    ['student record was created', ['AUD003']],
  ] as const) {
    test(`searches case-insensitively by ${value.trim()}`, async ({ adminPage: page }) => {
      await field(page, 'Search audit logs').fill(value);
      await expectIds(page, [...expected]);
      await expect(pager(page)).toContainText(`of ${expected.length} records`);
      await field(page, 'Search audit logs').clear();
      await expectIds(page, DEFAULT_IDS);
    });
  }

  for (const [severity, expected] of [
    ['INFO', ['AUD001', 'AUD003', 'AUD006']],
    ['WARNING', ['AUD002', 'AUD005']],
    ['CRITICAL', ['AUD004']],
  ] as const) {
    test(`filters ${severity} severity`, async ({ adminPage: page }) => {
      await field(page, 'Filter severity').selectOption(severity);
      await expectIds(page, [...expected]);
      await expectStats(page, 6, 4, 2, 1);
    });
  }

  for (const [outcome, expected] of [
    ['SUCCESS', ['AUD001', 'AUD003', 'AUD005', 'AUD006']],
    ['FAILURE', ['AUD002', 'AUD004']],
  ] as const) {
    test(`filters ${outcome} outcome`, async ({ adminPage: page }) => {
      await field(page, 'Filter outcome').selectOption(outcome);
      await expectIds(page, [...expected]);
      await expectStats(page, 6, 4, 2, 1);
    });
  }

  test('offers every supported event and filters exact event type', async ({ adminPage: page }) => {
    const event = field(page, 'Filter event');
    await expect(event.locator('option')).toHaveText([
      'All Events', 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'SESSION_EXPIRED',
      'ACCESS_DENIED', 'USER_CREATED', 'USER_UPDATED', 'USER_DELETED',
      'ROLE_CHANGED', 'PASSWORD_CHANGED', 'ACCOUNT_DISABLED', 'RESOURCE_CREATED',
      'RESOURCE_UPDATED', 'RESOURCE_DELETED',
    ]);
    await event.selectOption('ROLE_CHANGED');
    await expectIds(page, ['AUD005']);
    await event.selectOption('PASSWORD_CHANGED');
    await expect(heading(page, 'No audit events found.')).toBeVisible();
    await expect(pager(page)).toContainText('Showing 0–0 of 0 records');
  });

  test('combines severity, outcome, event, search and date predicates', async ({ adminPage: page }) => {
    await field(page, 'Filter severity').selectOption('WARNING');
    await field(page, 'Filter outcome').selectOption('SUCCESS');
    await field(page, 'Filter event').selectOption('ROLE_CHANGED');
    await field(page, 'Search audit logs').fill('demo admin');
    await field(page, 'Start Date').fill('2026-12-13');
    await field(page, 'End Date').fill('2026-12-13');
    await expectIds(page, ['AUD005']);
    await field(page, 'Filter outcome').selectOption('FAILURE');
    await expect(heading(page, 'No audit events found.')).toBeVisible();
    await expectIds(page, []);
    await expectStats(page, 6, 4, 2, 1);
  });

  test('shows an empty search result and restores list via reset', async ({ adminPage: page }) => {
    await field(page, 'Search audit logs').fill('NO-SUCH-EVENT-12345');
    await expect(heading(page, 'No audit events found.')).toBeVisible();
    await expectIds(page, []);
    await expect(pager(page)).toContainText('Showing 0–0 of 0 records');
    await expect(button(page, 'Previous page')).toBeDisabled();
    await expect(button(page, 'Next page')).toBeDisabled();
    await button(page, 'Reset Filters').click();
    await expect(field(page, 'Search audit logs')).toHaveValue('');
    await expectIds(page, DEFAULT_IDS);
  });

  test('reset clears all filters and resets page size', async ({ adminPage: page }) => {
    await field(page, 'Search audit logs').fill('admin');
    await field(page, 'Filter severity').selectOption('INFO');
    await field(page, 'Filter outcome').selectOption('SUCCESS');
    await field(page, 'Filter event').selectOption('LOGIN_SUCCESS');
    await field(page, 'Start Date').fill('2026-12-13');
    await field(page, 'End Date').fill('2026-12-13');
    await field(page, 'Rows per page').selectOption('25');
    await expectIds(page, ['AUD001']);
    await button(page, 'Reset Filters').click();
    for (const [label, expected] of [
      ['Search audit logs', ''], ['Filter severity', 'ALL'], ['Filter outcome', 'ALL'],
      ['Filter event', 'ALL'], ['Start Date', ''], ['End Date', ''], ['Rows per page', '10'],
    ]) {
      await expect(field(page, label)).toHaveValue(expected);
    }
    await expectIds(page, DEFAULT_IDS);
  });

  test('sets mutually constrained date input bounds', async ({ adminPage: page }) => {
    await field(page, 'Start Date').fill('2026-12-12');
    await expect(field(page, 'End Date')).toHaveAttribute('min', '2026-12-12');
    await field(page, 'End Date').fill('2026-12-14');
    await expect(field(page, 'Start Date')).toHaveAttribute('max', '2026-12-14');
    await button(page, 'Reset Filters').click();
    await expect(field(page, 'End Date')).not.toHaveAttribute('min', /.+/);
    await expect(field(page, 'Start Date')).not.toHaveAttribute('max', /.+/);
  });

  test('reports an inverted date range and recovers when corrected', async ({ adminPage: page }) => {
    // Programmatic input permits testing the invalid range despite native min/max.
    await field(page, 'Start Date').fill('2026-12-14');
    await field(page, 'End Date').fill('2026-12-13');
    const error = page.getByRole('alert').filter({ hasText: 'Unable to load audit logs' });
    await expect(error).toContainText('Start date must not be after end date.');
    await expect(table(page)).toHaveCount(0);
    await field(page, 'Start Date').fill('2026-12-13');
    await expect(error).toHaveCount(0);
    await expectIds(page, DEFAULT_IDS);
  });

  test('displays complete detail values and closes via the close button', async ({ adminPage: page }) => {
    await openDetails(page, 'AUD003');
    for (const [label, value] of [
      ['Event ID', 'AUD003'], ['Event', 'RESOURCE_CREATED'], ['Actor ID', 'demo-admin'],
      ['Actor', 'Demo Admin'], ['Role', 'ADMIN'], ['Resource', 'Students'], ['Resource ID', 'ST001'],
    ]) {
      await expect(detail(page, label)).toHaveText(value);
    }
    await expect(detail(page, 'Timestamp (IST)')).toHaveText('13/12/2026, 10:40:15 am');
    await expect(dialog(page).getByText('INFO', { exact: true })).toBeVisible();
    await expect(dialog(page).getByText('SUCCESS', { exact: true })).toBeVisible();
    await expect(dialog(page).getByText('A student record was created.', { exact: true })).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Close dialog', exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expectIds(page, DEFAULT_IDS);
  });

  test('renders unknown actor and missing resource identifiers safely', async ({ adminPage: page }) => {
    await openDetails(page, 'AUD002');
    await expect(detail(page, 'Actor ID')).toHaveText('Unknown');
    await expect(detail(page, 'Actor')).toHaveText('Unknown');
    await expect(detail(page, 'Role')).toHaveText('UNKNOWN');
    await expect(detail(page, 'Resource ID')).toHaveText('N/A');
    await expect(dialog(page).getByText('WARNING', { exact: true })).toBeVisible();
    await expect(dialog(page).getByText('FAILURE', { exact: true })).toBeVisible();
    await expect(dialog(page).getByText('Authentication failed.', { exact: true })).toBeVisible();
  });

  test('closes detail on Escape and opens a different record without stale values', async ({ adminPage: page }) => {
    await openDetails(page, 'AUD001');
    await expect(detail(page, 'Event ID')).toHaveText('AUD001');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await openDetails(page, 'AUD004');
    await expect(detail(page, 'Event ID')).toHaveText('AUD004');
    await expect(detail(page, 'Event')).toHaveText('ACCESS_DENIED');
    await expect(dialog(page).getByText('CRITICAL', { exact: true })).toBeVisible();
    await expect(dialog(page).getByText('Administrator access was denied.', { exact: true })).toBeVisible();
  });

  test('keeps records unchanged during read-only search, detail and refresh', async ({ adminPage: page }) => {
    const before = await readLogs(page);
    await field(page, 'Filter severity').selectOption('CRITICAL');
    await expectIds(page, ['AUD004']);
    await openDetails(page, 'AUD004');
    await expect(detail(page, 'Event ID')).toHaveText('AUD004');
    await expect(dialog(page).getByRole('button')).toHaveCount(1);
    await expect(dialog(page).getByRole('button', { name: 'Close dialog' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await button(page, 'Refresh').click();
    await expect(button(page, 'Refresh')).toBeEnabled();
    await expectIds(page, ['AUD004']);
    await expect(table(page).getByRole('button')).toHaveCount(1);
    expect(await readLogs(page)).toEqual(before);
  });
});

const BOUNDARIES: AuditLog[] = [
  { ...BASE, id: 'E2E-PREVIOUS-DAY', createdAt: '2026-12-13T18:29:59.000Z' },
  { ...BASE, id: 'E2E-DAY-START', createdAt: '2026-12-13T18:30:00.000Z' },
  { ...BASE, id: 'E2E-DAY-END', createdAt: '2026-12-14T18:29:59.000Z' },
  { ...BASE, id: 'E2E-NEXT-DAY', createdAt: '2026-12-14T18:30:00.000Z' },
];

test('includes both IST midnight boundaries of a selected day but excludes adjacent days', async ({ adminPage: page }) => {
  await addLogs(page, BOUNDARIES);
  await openAudit(page);
  await field(page, 'Start Date').fill('2026-12-14');
  await field(page, 'End Date').fill('2026-12-14');
  await expectIds(page, ['E2E-DAY-END', 'E2E-DAY-START']);
  await expect(row(page, 'E2E-DAY-START')).toContainText('14/12/2026, 12:00:00 am');
  await expect(row(page, 'E2E-DAY-END')).toContainText('14/12/2026, 11:59:59 pm');
  await openDetails(page, 'E2E-DAY-START');
  await expect(detail(page, 'Timestamp (IST)')).toHaveText('14/12/2026, 12:00:00 am');
});

test('supports an inclusive start-only date filter', async ({ adminPage: page }) => {
  await addLogs(page, BOUNDARIES);
  await openAudit(page);
  await field(page, 'Start Date').fill('2026-12-14');
  await expectIds(page, ['E2E-NEXT-DAY', 'E2E-DAY-END', 'E2E-DAY-START']);
});

test('supports an inclusive end-only date filter', async ({ adminPage: page }) => {
  await addLogs(page, BOUNDARIES);
  await openAudit(page);
  await field(page, 'End Date').fill('2026-12-13');
  await expectIds(page, ['E2E-PREVIOUS-DAY', ...DEFAULT_IDS]);
});

test('paginates a multi-page list without gaps or duplicates', async ({ adminPage: page }) => {
  const logs = manyLogs(20);
  const expected = [...logs].reverse().map(log => log.id).concat(DEFAULT_IDS);
  await addLogs(page, logs);
  await openAudit(page);
  await expectStats(page, 26, 24, 2, 1);
  await expectIds(page, expected.slice(0, 10));
  await expect(pager(page)).toContainText('Showing 1–10 of 26 records');
  await expect(button(page, 'Previous page')).toBeDisabled();
  await button(page, 'Next page').click();
  await expectIds(page, expected.slice(10, 20));
  await expect(pager(page)).toContainText('Showing 11–20 of 26 records');
  await button(page, 'Next page').click();
  await expectIds(page, expected.slice(20));
  await expect(pager(page)).toContainText('Showing 21–26 of 26 records');
  await expect(button(page, 'Next page')).toBeDisabled();
  await button(page, 'Previous page').click();
  await expectIds(page, expected.slice(10, 20));
});

test('changing page size returns to page one and supports all size options', async ({ adminPage: page }) => {
  const logs = manyLogs(24);
  const expected = [...logs].reverse().map(log => log.id).concat(DEFAULT_IDS);
  await addLogs(page, logs);
  await openAudit(page);
  await button(page, 'Next page').click();
  await expect(pager(page)).toContainText('Showing 11–20 of 30 records');
  await field(page, 'Rows per page').selectOption('25');
  await expectIds(page, expected.slice(0, 25));
  await expect(pager(page)).toContainText('Showing 1–25 of 30 records');
  await button(page, 'Next page').click();
  await expectIds(page, expected.slice(25));
  for (const size of ['50', '100']) {
    await field(page, 'Rows per page').selectOption(size);
    await expectIds(page, expected);
    await expect(pager(page)).toContainText('Showing 1–30 of 30 records');
    await expect(button(page, 'Next page')).toBeDisabled();
  }
  await button(page, 'Reset Filters').click();
  await expectIds(page, expected.slice(0, 10));
  await expect(field(page, 'Rows per page')).toHaveValue('10');
});

test('severity filter restarts pagination at page one when multiple filtered pages remain', async ({ adminPage: page }) => {
  const logs = manyLogs(25);
  const expected = [...logs].reverse().map(log => log.id);
  await addLogs(page, logs);
  await openAudit(page);
  await button(page, 'Next page').click();
  await expect(pager(page)).toContainText('Showing 11–20 of 31 records');
  await field(page, 'Filter severity').selectOption('INFO');
  await expectIds(page, expected.slice(0, 10));
  await expect(pager(page)).toContainText('Showing 1–10 of 28 records');
  await expect(button(page, 'Previous page')).toBeDisabled();
});

test('debounced search returns to page one and filters newly entered terms', async ({ adminPage: page }) => {
  const logs = manyLogs(25);
  await addLogs(page, logs);
  await openAudit(page);
  await button(page, 'Next page').click();
  await expect(pager(page)).toContainText('Showing 11–20 of 31 records');
  await field(page, 'Search audit logs').fill('Synthetic page event');
  await expectIds(page, [...logs].reverse().slice(0, 10).map(log => log.id));
  await expect(pager(page)).toContainText('Showing 1–10 of 25 records');
  await field(page, 'Search audit logs').fill('Synthetic page event 25');
  await expectIds(page, ['E2E-PAGE-025']);
});

test('Refresh fetches new logs and updates global statistics', async ({ adminPage: page }) => {
  await openAudit(page);
  await expectStats(page, 6, 4, 2, 1);
  const newLog: AuditLog = { ...BASE, event: 'ACCESS_DENIED', severity: 'CRITICAL', outcome: 'FAILURE' };
  await addLogs(page, [newLog]);
  await button(page, 'Refresh').click();
  await expectIds(page, [newLog.id, ...DEFAULT_IDS]);
  await expectStats(page, 7, 4, 3, 2);
});

test('Refresh retains selected filters while global summary reflects all events', async ({ adminPage: page }) => {
  await openAudit(page);
  await field(page, 'Filter severity').selectOption('WARNING');
  await expectIds(page, ['AUD002', 'AUD005']);
  await addLogs(page, [
    { ...BASE, id: 'E2E-WARNING', severity: 'WARNING' },
    { ...BASE, id: 'E2E-CRITICAL', severity: 'CRITICAL', outcome: 'FAILURE' },
  ]);
  await button(page, 'Refresh').click();
  await expectIds(page, ['E2E-WARNING', 'AUD002', 'AUD005']);
  await expect(field(page, 'Filter severity')).toHaveValue('WARNING');
  await expectStats(page, 8, 5, 3, 2);
});

async function failOnce(page: Page, method: 'getLogs' | 'getStatistics' | 'getLog') {
  await page.evaluate(async name => {
    const path = '/src/features/audit-logs/services/audit-log.service.ts';
    const { auditLogService } = await import(/* @vite-ignore */ path);
    const original = auditLogService[name].bind(auditLogService);
    auditLogService[name] = async () => {
      auditLogService[name] = original;
      throw new Error(`Synthetic ${name} failure`);
    };
  }, method);
}

test('recovers from list loading failure without losing statistics', async ({ adminPage: page }) => {
  await failOnce(page, 'getLogs');
  await navigateTo(page, 'ADMIN', 'Audit Logs');
  const error = page.getByRole('alert').filter({ hasText: 'Unable to load audit logs' });
  await expect(error).toContainText('Synthetic getLogs failure');
  await expect(table(page)).toHaveCount(0);
  await expectStats(page, 6, 4, 2, 1);
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(error).toHaveCount(0);
  await expectIds(page, DEFAULT_IDS);
});

test('recovers from statistics failure while preserving the list', async ({ adminPage: page }) => {
  await failOnce(page, 'getStatistics');
  await navigateTo(page, 'ADMIN', 'Audit Logs');
  const error = page.getByRole('alert').filter({ hasText: 'Unable to load statistics' });
  await expect(error).toContainText('Synthetic getStatistics failure');
  await expect(statistic(page, 'Total Events')).toHaveText('—');
  await expectIds(page, DEFAULT_IDS);
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(error).toHaveCount(0);
  await expectStats(page, 6, 4, 2, 1);
});

test('recovers from detail failure using Try Again', async ({ adminPage: page }) => {
  await openAudit(page);
  await failOnce(page, 'getLog');
  await openDetails(page, 'AUD001');
  const error = dialog(page).getByRole('alert');
  await expect(error).toContainText('Synthetic getLog failure');
  await error.getByRole('button', { name: 'Try Again', exact: true }).click();
  await expect(error).toHaveCount(0);
  await expect(detail(page, 'Event ID')).toHaveText('AUD001');
});

test('refresh is disabled while a statistics refetch is pending', async ({ adminPage: page }) => {
  await openAudit(page);
  // An explicit controlled promise is used instead of arbitrary sleep.
  await page.evaluate(async () => {
    const path = '/src/features/audit-logs/services/audit-log.service.ts';
    const { auditLogService } = await import(/* @vite-ignore */ path);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    const original = auditLogService.getStatistics.bind(auditLogService);
    auditLogService.getStatistics = async () => {
      await gate;
      auditLogService.getStatistics = original;
      return original();
    };
    Object.assign(window, { __releaseAuditE2E: release });
  });
  await button(page, 'Refresh').click();
  await expect(button(page, 'Refresh')).toBeDisabled();
  await page.evaluate(() => {
    (window as Window & { __releaseAuditE2E?: () => void }).__releaseAuditE2E?.();
  });
  await expect(button(page, 'Refresh')).toBeEnabled();
  await expectStats(page, 6, 4, 2, 1);
});

// Direct mock service checks supplement, but do not replace, browser UI checks.
test('mock service rejects a missing audit detail with NOT_FOUND', async ({ adminPage: page }) => {
  const error = await page.evaluate(async () => {
    const path = '/src/features/audit-logs/services/audit-log.service.ts';
    const { auditLogService } = await import(/* @vite-ignore */ path);
    try { await auditLogService.getLog('NOT-A-REAL-LOG'); return null; }
    catch (e) {
      const error = e as { message: string; code: string; statusCode: number };
      return { message: error.message, code: error.code, statusCode: error.statusCode };
    }
  });
  expect(error).toEqual({ message: 'Audit log not found.', code: 'NOT_FOUND', statusCode: 404 });
});

test('mock repository returns detached copies rather than exposing stored object references', async ({ adminPage: page }) => {
  const before = await readLogs(page);
  await page.evaluate(async () => {
    const path = '/src/mocks/audit-log.repository.ts';
    const { auditLogRepository } = await import(/* @vite-ignore */ path);
    const copy = auditLogRepository.getAll();
    copy[0].description = 'Changed copy only';
    copy.pop();
  });
  expect(await readLogs(page)).toEqual(before);
});

async function expectMockAccessDenied(page: Page) {
  const errors = await page.evaluate(async filters => {
    const path = '/src/features/audit-logs/services/audit-log.service.ts';
    const { auditLogService } = await import(/* @vite-ignore */ path);
    const calls = [
      () => auditLogService.getLogs(filters),
      () => auditLogService.getLog('AUD001'),
      () => auditLogService.getStatistics(),
    ];
    return Promise.all(calls.map(async call => {
      try { await call(); return null; }
      catch (e) {
        const error = e as { code: string; statusCode: number };
        return { code: error.code, statusCode: error.statusCode };
      }
    }));
  }, DEFAULT_FILTERS);
  expect(errors).toEqual(Array(3).fill({ code: 'FORBIDDEN', statusCode: 403 }));
}

test('redirects anonymous access and denies direct mock service calls', async ({ page }) => {
  await page.goto(ROUTES.ADMIN.AUDIT_LOGS);
  await expectLoginPage(page);
  await expectMockAccessDenied(page);
});

test('denies TEACHER route and direct mock service access', async ({ teacherPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.AUDIT_LOGS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectMockAccessDenied(page);
});

test('denies STUDENT route and direct mock service access', async ({ studentPage: page }) => {
  await navigateWithinApp(page, ROUTES.ADMIN.AUDIT_LOGS);
  await expectPath(page, ROUTES.UNAUTHORIZED);
  await expect(heading(page, 'Access Denied')).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await expectMockAccessDenied(page);
});
