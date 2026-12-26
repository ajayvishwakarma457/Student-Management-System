import type { AxiosAdapter, CreateAxiosDefaults, InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import { AxiosError } from 'axios';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, configure, getConfig, render, screen, waitFor } from '@testing-library/react';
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

function response(request: InternalAxiosRequestConfig, data: unknown = { success: true, message: 'Revoked' }, status = 200): AxiosResponse {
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
  await user.click(screen.getByRole('menuitem', { name: 'Logout all sessions' }));
  await screen.findByRole('dialog', { name: 'Logout all sessions' });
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

describe('UserMenu real logout-all wiring (mock transport)', { timeout: 30000 }, () => {
  it('keeps ordinary logout in mock mode without offering logout all', async () => {
    mocks.config.ENABLE_MOCK_AUTH = true;
    await signIn('demo-user');
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openMenu(user);
    expect(screen.queryByRole('menuitem', { name: 'Logout all sessions' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Logout' })).toBeInTheDocument();
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it.each(['ADMIN', 'TEACHER', 'STUDENT'] as const)('offers logout all for %s and restores focus after cancelling', async (role) => {
    await signIn('role-user', role);
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    expect(screen.getByText('You will need to sign in again.')).toBeInTheDocument();
    expect(mocks.transport).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Open account menu' })).toHaveFocus());
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('disables the logout-all action when tokens are unavailable', async () => {
    tokenService.clearTokens();
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openMenu(user);
    const item = screen.getByRole('menuitem', { name: 'Logout all sessions' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    await user.click(item);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it('dispatches only on confirmation and clears the session once', async () => {
    queryClient.setQueryData(['private'], { id: 'one' });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    expect(mocks.transport).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Logout all sessions' }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledExactlyOnceWith('Logged out from all sessions successfully. Please sign in again.'));
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    const request = mocks.transport.mock.calls[0][0];
    expect(request.url).toBe('/auth/logout-all');
    expect(request.method).toBe('post');
    expect(request.headers.get('Authorization')).toBe('Bearer access-user1');
    expect([undefined, '', '{}']).toContain(request.data);
    expect(tokenService.hasTokens()).toBe(false);
    expect(queryClient.getQueryData(['private'])).toBeUndefined();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('retains the session and displays a safe error after backend failure', async () => {
    mocks.transport.mockImplementation(async (request) => {
      throw new AxiosError('fixture secret', undefined, request, undefined, response(request, { message: 'fixture secret' }, 500));
    });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Logout all sessions' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not confirm logout from all sessions.');
    expect(screen.queryByText('fixture secret')).not.toBeInTheDocument();
    expect(tokenService.getAccessToken()).toBe('access-user1');
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.transport).toHaveBeenCalledTimes(1);
  });

  it('preserves the normal logout API as a separate operation', async () => {
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openMenu(user);
    await user.click(screen.getByRole('menuitem', { name: 'Logout' }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('Signed out successfully.'));
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(mocks.transport.mock.calls[0][0].url).toBe('/auth/logout');
    expect(JSON.parse(mocks.transport.mock.calls[0][0].data)).toEqual({ refreshToken: 'refresh-user1' });
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('allows a deliberate retry after a failed request, without automatic replay', async () => {
    mocks.transport.mockImplementationOnce(async (request) => {
      throw new AxiosError('fixture timeout', 'ECONNABORTED', request);
    });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Logout all sessions' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not confirm logout from all sessions.');
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(tokenService.getAccessToken()).toBe('access-user1');
    await user.click(screen.getByRole('button', { name: 'Logout all sessions' }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledExactlyOnceWith('Logged out from all sessions successfully. Please sign in again.'));
    expect(mocks.transport).toHaveBeenCalledTimes(2);
    expect(tokenService.hasTokens()).toBe(false);
  });

  it('prevents another confirmation or dismissal while a request is pending', async () => {
    let finish!: () => void;
    const gate = new Promise<void>((r) => { finish = r; });
    mocks.transport.mockImplementation(async (request) => { await gate; return response(request); });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Logout all sessions' }));
    await waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Logging out...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Logout all sessions' })).toBeInTheDocument();
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    await act(async () => { finish(); await gate; });
    await waitFor(() => expect(mocks.success).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('discards a confirmation opened for an old login', async () => {
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await act(async () => { await signIn('user2'); });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.transport).not.toHaveBeenCalled();
    await openDialog(user);
    expect(screen.getByRole('dialog', { name: 'Logout all sessions' })).toBeInTheDocument();
  });

  it('does not clear or notify a newer login when the revocation finishes late', async () => {
    let finish!: () => void;
    const gate = new Promise<void>((r) => { finish = r; });
    mocks.transport.mockImplementation(async (request) => { await gate; return response(request); });
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Logout all sessions' }));
    await waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));
    const mutation = queryClient.getMutationCache().getAll().find(
      (entry) => entry.options.mutationKey?.join('/') === 'auth/logout-all',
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

  it('keeps password change and logout all as separate confirmation actions', async () => {
    const user = userEvent.setup({ delay: null });
    renderMenu();
    await openDialog(user);
    expect(screen.queryByRole('dialog', { name: 'Change password' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await openMenu(user);
    await user.click(screen.getByRole('menuitem', { name: 'Change password' }));
    expect(await screen.findByRole('dialog', { name: 'Change password' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Logout all sessions' })).not.toBeInTheDocument();
    expect(mocks.transport).not.toHaveBeenCalled();
  });
});
