import '../utils/integration-setup';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loginAs } from '../utils/test-auth';
import { renderWithProviders } from '../utils/render-with-providers';
import AuditLogListPage from '../../src/features/audit-logs/pages/AuditLogListPage';
import { auditLogService as service } from '../../src/features/audit-logs/services/audit-log.service';
import { auditLogRepository } from '../../src/mocks/audit-log.repository';
import type { AuditLogFilters } from '../../src/features/audit-logs/types/audit-log.types';

const filters: AuditLogFilters = { search: '', severity: 'ALL', outcome: 'ALL', event: 'ALL', startDate: '', endDate: '', page: 1, limit: 10 };
const list = (overrides: Partial<AuditLogFilters> = {}) => service.getLogs({ ...filters, ...overrides });
const ids = async (overrides: Partial<AuditLogFilters> = {}) => (await list(overrides)).items.map(x => x.id);

describe('Audit log UI', () => {
  beforeEach(async () => { await loginAs('ADMIN'); });
  it('renders page and existing events', async () => {
    renderWithProviders(<AuditLogListPage />);
    expect(await screen.findByRole('heading', { name: 'Security Audit Logs' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'View event AUD001' })).toBeInTheDocument();
  });
  it('renders statistics', async () => {
    renderWithProviders(<AuditLogListPage />);
    for (const [label, value] of [['Total Events', '6'], ['Successful Events', '4'], ['Failed Events', '2'], ['Critical Events', '1']]) {
      const cardContent = screen.getByText(label).parentElement?.parentElement;
      if (!cardContent) throw new Error('Statistics container missing');
      expect(await within(cardContent).findByText(value)).toBeInTheDocument();
    }
  });
  it('opens event details', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AuditLogListPage />);
    await user.click(await screen.findByRole('button', { name: 'View event AUD001' }));
    const dialog = await screen.findByRole('dialog', { name: 'Audit Log Details' });
    expect(await within(dialog).findByText('Administrator signed in.')).toBeInTheDocument();
    expect(within(dialog).getByText('AUD001')).toBeInTheDocument();
  });
  it('searches events', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AuditLogListPage />);
    await screen.findByRole('button', { name: 'View event AUD001' });
    await user.type(screen.getByLabelText('Search audit logs'), 'Authentication failed');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'View event AUD002' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'View event AUD001' })).not.toBeInTheDocument();
    }, { timeout: 3000 });
  });
  it('filters severity and resets filters', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AuditLogListPage />);
    await screen.findByRole('button', { name: 'View event AUD001' });
    await user.selectOptions(screen.getByLabelText('Filter severity'), 'CRITICAL');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'View event AUD004' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'View event AUD001' })).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Reset Filters' }));
    expect(await screen.findByRole('button', { name: 'View event AUD001' })).toBeInTheDocument();
  });
  it('shows service errors', async () => {
    const spy = vi.spyOn(service, 'getLogs').mockRejectedValue(new Error('Synthetic audit error'));
    try {
      renderWithProviders(<AuditLogListPage />);
      expect(await screen.findByText('Unable to load audit logs')).toBeInTheDocument();
      expect(screen.getByText('Synthetic audit error')).toBeInTheDocument();
    } finally { spy.mockRestore(); }
  });
});

describe('Audit log service', () => {
  beforeEach(async () => { await loginAs('ADMIN'); });
  it('sorts newest first', async () => { expect(await ids()).toEqual(['AUD001','AUD002','AUD003','AUD004','AUD005','AUD006']); });
  it('retrieves individual event', async () => { expect(await service.getLog('AUD004')).toMatchObject({ event: 'ACCESS_DENIED', severity: 'CRITICAL', outcome: 'FAILURE' }); });
  it('rejects missing event', async () => { await expect(service.getLog('missing')).rejects.toThrow('Audit log not found.'); });
  it('searches case-insensitively and trims', async () => { expect(await ids({ search: '  demo admin  ' })).toEqual(['AUD001','AUD003','AUD005']); });
  it.each([['INFO',['AUD001','AUD003','AUD006']],['WARNING',['AUD002','AUD005']],['CRITICAL',['AUD004']]] as const)('filters %s severity', async (severity, expected) => { expect(await ids({ severity })).toEqual(expected); });
  it.each([['SUCCESS',['AUD001','AUD003','AUD005','AUD006']],['FAILURE',['AUD002','AUD004']]] as const)('filters %s outcome', async (outcome, expected) => { expect(await ids({ outcome })).toEqual(expected); });
  it('filters event type', async () => { expect(await ids({ event: 'ROLE_CHANGED' })).toEqual(['AUD005']); });
  it('combines filters', async () => { expect(await ids({ severity: 'WARNING', outcome: 'SUCCESS', search: 'users' })).toEqual(['AUD005']); });
  it('includes both date boundaries', async () => { expect(await ids({ startDate: '2026-12-13', endDate: '2026-12-13' })).toHaveLength(6); });
  it('excludes records before start date', async () => { expect(await ids({ startDate: '2026-12-14' })).toEqual([]); });
  it('excludes records after end date', async () => { expect(await ids({ endDate: '2026-12-12' })).toEqual([]); });
  it('rejects reversed dates', async () => { await expect(list({ startDate: '2026-12-14', endDate: '2026-12-13' })).rejects.toThrow('Start date must not be after end date.'); });
  it('uses IST date at UTC midnight boundary', async () => {
    const record = { ...auditLogRepository.getAll()[0], createdAt: '2026-12-12T20:00:00.000Z' };
    const spy = vi.spyOn(auditLogRepository, 'getAll').mockReturnValue([record]);
    try { expect(await ids({ startDate: '2026-12-13', endDate: '2026-12-13' })).toEqual([record.id]); }
    finally { spy.mockRestore(); }
  });
  it('paginates and clamps page', async () => {
    expect(await ids({ page: 2, limit: 2 })).toEqual(['AUD003','AUD004']);
    expect((await list({ page: 99, limit: 2 })).pagination).toEqual({ page: 3, limit: 2, total: 6, totalPages: 3 });
  });
  it('clamps limit', async () => { expect((await list({ limit: 999 })).pagination.limit).toBe(100); expect((await list({ limit: -1 })).pagination.limit).toBe(1); });
  it('returns empty pagination', async () => { expect(await list({ search: 'no-such-event-xyz' })).toEqual({ items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } }); });
  it('calculates all-time statistics', async () => { await list({ severity: 'CRITICAL' }); expect(await service.getStatistics()).toEqual({ totalEvents: 6, successfulEvents: 4, failedEvents: 2, criticalEvents: 1 }); });
  it('returns independent snapshots', async () => { const record = await service.getLog('AUD001'); Object.assign(record, { description: 'Changed' }); expect((await service.getLog('AUD001')).description).toBe('Administrator signed in.'); });
  it('exposes no update or delete operations', () => { expect(Object.keys(service).sort()).toEqual(['getLog','getLogs','getStatistics']); });
});

describe('Audit log access control', () => {
  async function assertDenied() {
    await expect(list()).rejects.toThrow('Administrator access required.');
    await expect(service.getLog('AUD001')).rejects.toThrow('Administrator access required.');
    await expect(service.getStatistics()).rejects.toThrow('Administrator access required.');
  }
  it.each(['TEACHER','STUDENT'] as const)('rejects %s', async role => { await loginAs(role); await assertDenied(); });
  it('rejects unauthenticated access', assertDenied);
});
