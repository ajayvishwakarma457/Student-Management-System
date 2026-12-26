import type { AxiosAdapter, CreateAxiosDefaults, InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import { AxiosError } from 'axios';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, configure, fireEvent, getConfig, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  transport: vi.fn<AxiosAdapter>(),
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  config: {
    ENABLE_MOCK_AUTH: false,
    ENABLE_DEBUG: false,
    IS_DEVELOPMENT: true,
    API_BASE_URL: 'http://127.0.0.1:5000/api/v1',
    API_TIMEOUT: 1000,
  },
}));

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  const axios = new Proxy(actual.default, {
    get(target, key, receiver) {
      if (key === 'create') {
        return (options?: CreateAxiosDefaults) => target.create({ ...options, adapter: mocks.transport });
      }
      return Reflect.get(target, key, receiver);
    },
  });
  return { ...actual, default: axios };
});
vi.mock('../../src/config/env', () => ({ env: mocks.config }));
vi.mock('sonner', () => ({ toast: { success: mocks.success, warning: mocks.warning, error: mocks.error } }));

import UserMenu from '../../src/layouts/components/UserMenu';
import { queryClient } from '../../src/lib/query-client';
import { useAuthStore } from '../../src/stores/auth.store';
import { tokenService } from '../../src/services/token.service';
import type { Role } from '../../src/constants/roles';

const previousTimeout = getConfig().asyncUtilTimeout;
beforeAll(() => configure({ asyncUtilTimeout: 10000 }));
afterAll(() => configure({ asyncUtilTimeout: previousTimeout }));

const fixture = { currentPassword: 'fixture-old', newPassword: 'fixture-new-123456' };
const confirmation = fixture.newPassword;

function response(request: InternalAxiosRequestConfig, data: unknown = { success: true, message: 'Changed' }, status = 200): AxiosResponse {
  return { config: request, data, status, statusText: String(status), headers: {} };
}

async function signIn(id = 'user1', role: Role = 'ADMIN') {
  await useAuthStore.getState().setSession({
    user: { id, name: 'Test User', email: 'sample@example.test', role },
    expiresAt: Date.now() + 60_000,
    tokens: { accessToken: `access-${id}`, refreshToken: `refresh-${id}` },
  });
}

function renderMenu() {
  return render(<QueryClientProvider client={queryClient}><UserMenu /></QueryClientProvider>);
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Open account menu' }));
  await screen.findByRole('menu');
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await openMenu(user);
  await user.click(screen.getByRole('menuitem', { name: 'Change password' }));
  await screen.findByRole('dialog', { name: 'Change password' });
}

function fields() {
  return {
    current: screen.getByLabelText(/^Current password/i, { selector: 'input' }),
    next: screen.getByLabelText(/^New password/i, { selector: 'input' }),
    confirm: screen.getByLabelText(/^Confirm new password/i, { selector: 'input' }),
  };
}

async function submit(user: ReturnType<typeof userEvent.setup>) {
  const f = fields();
  fireEvent.change(f.current, { target: { value: fixture.currentPassword } });
  fireEvent.change(f.next, { target: { value: fixture.newPassword } });
  fireEvent.change(f.confirm, { target: { value: confirmation } });
  await user.click(screen.getByRole('button', { name: 'Change password' }));
}

beforeEach(async () => {
  mocks.config.ENABLE_MOCK_AUTH = false;
  mocks.transport.mockReset();
  mocks.transport.mockImplementation(async (request) => response(request));
  await signIn();
});

afterEach(async () => {
  await useAuthStore.getState().reset();
  mocks.config.ENABLE_MOCK_AUTH = false;
  queryClient.clear();
});

describe('UserMenu real password change wiring (mock transport)', { timeout: 30000 }, () => {
  it('preserves the mock account menu without a live password action', async () => {
    mocks.config.ENABLE_MOCK_AUTH = true;
    await signIn('demo-user');
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openMenu(user);
    expect(screen.queryByRole('menuitem', { name: 'Change password' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Logout' })).toBeInTheDocument();
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it.each(['ADMIN', 'TEACHER', 'STUDENT'] as const)('opens the dialog for %s and restores account menu focus on cancel', async (role) => {
    await signIn('role-user', role);
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    expect(fields().current).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Open account menu' })).toHaveFocus());
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('disables password change when no tokens remain', async () => {
    tokenService.clearTokens();
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openMenu(user);
    const item = screen.getByRole('menuitem', { name: 'Change password' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    await user.click(item);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('connects the dialog to the change-password request and signs out exactly once', async () => {
    queryClient.setQueryData(['private'], { id: 'old' });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await submit(user);
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('Password changed successfully. Please sign in again.'));
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    const request = mocks.transport.mock.calls[0][0];
    expect(request.url).toBe('/auth/change-password');
    expect(request.method).toBe('post');
    expect(request.headers.get('Authorization')).toBe('Bearer access-user1');
    expect(JSON.parse(request.data)).toEqual(fixture);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(tokenService.hasTokens()).toBe(false);
    expect(queryClient.getQueryData(['private'])).toBeUndefined();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the dialog available and session intact for an invalid current password', async () => {
    mocks.transport.mockImplementation(async (request) => {
      throw new AxiosError('fixture error', undefined, request, undefined, response(request, { message: fixture.currentPassword }, 401));
    });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await submit(user);
    expect(await screen.findByText('Current password is incorrect or your session is no longer valid.')).toBeInTheDocument();
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(tokenService.getAccessToken()).toBe('access-user1');
    expect(fields().current).toHaveValue('');
    expect(fields().next).toHaveValue('');
    expect(fields().confirm).toHaveValue('');
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('discards a dialog opened by an old session before a new login', async () => {
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    fireEvent.change(fields().current, { target: { value: fixture.currentPassword } });
    await act(async () => { await signIn('user2'); });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.transport).not.toHaveBeenCalled();
    await openDialog(user);
    expect(fields().current).toHaveValue('');
    expect(fields().next).toHaveValue('');
  });

  it('does not show stale success or clear a newer login when the request finishes late', async () => {
    let finish!: () => void;
    const gate = new Promise<void>((r) => { finish = r; });
    mocks.transport.mockImplementation(async (request) => {
      await gate;
      return response(request);
    });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await submit(user);
    await waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));
    const mutation = queryClient.getMutationCache().getAll().find(
      (entry) => entry.options.mutationKey?.join('/') === 'auth/change-password',
    );
    expect(mutation?.state.status).toBe('pending');
    await act(async () => { await signIn('user2'); });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await act(async () => { finish(); await gate; });
    await waitFor(() => expect(mutation?.state.status).toBe('error'));
    expect(tokenService.getAccessToken()).toBe('access-user2');
    expect(useAuthStore.getState().user?.id).toBe('user2');
    expect(mocks.success).not.toHaveBeenCalled();
  });
});
