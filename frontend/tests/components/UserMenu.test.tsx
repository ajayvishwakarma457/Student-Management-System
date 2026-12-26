import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode, ButtonHTMLAttributes } from 'react';
import UserMenu from '../../src/layouts/components/UserMenu';
import type { LogoutResult } from '../../src/hooks/useLogout';

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn(),
  loading: false, status: 'authenticated',
  user: { name: 'Admin User', role: 'admin' } as { name: string; role: string } | null,
}));
vi.mock('../../src/stores', () => ({
  useAuthStore: Object.assign(
    (selector: (state: { user: typeof mocks.user }) => unknown) => selector({ user: mocks.user }),
    { getState: () => ({ status: mocks.status }) },
  ),
}));
vi.mock('../../src/hooks/useLogout', () => ({
  useLogout: () => ({ mutateAsync: mocks.mutateAsync, isPending: mocks.loading }),
}));
vi.mock('sonner', () => ({ toast: { success: mocks.success, warning: mocks.warning, error: mocks.error } }));
vi.mock('../../src/components/ui', async () => {
  const { useState } = await import('react');
  return {
    Avatar: ({ name }: { name: string }) => <span aria-hidden="true">{name.slice(0, 1)}</span>,
    // Button: ({ variant: _variant, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) => <button {...props} />,
    Button: ({variant: _variant,...props}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?: string;}) => {void _variant;return <button {...props} />},
    DropdownMenu: ({ trigger, items }: { trigger: ReactNode; items: { id: string; label: string; disabled?: boolean; onSelect: () => void }[] }) => {
      const [open, setOpen] = useState(false);
      return <><div onClick={() => setOpen(true)}>{trigger}</div>{open && <div role="menu">{items.map(item => <button key={item.id} role="menuitem" disabled={item.disabled} onClick={item.onSelect}>{item.label}</button>)}</div>}</>;
    },
  };
});
function deferred() {
  let resolve!: (value: LogoutResult) => void;
  const promise = new Promise<LogoutResult>(r => { resolve = r; });
  return { promise, resolve };
}
function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }));
  return screen.getByRole('menuitem', { name: 'Logout' });
}
function mockOutcome(serverRevocation: LogoutResult['serverRevocation']) {
  mocks.mutateAsync.mockImplementation(async () => {
    mocks.status = 'unauthenticated';
    return { serverRevocation };
  });
}
describe('UserMenu logout', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.user = { name: 'Admin User', role: 'admin' };
    mocks.status = 'authenticated';
    mocks.loading = false;
    mockOutcome('confirmed');
  });
  afterEach(cleanup);
  it('displays the authenticated user name and role', () => {
    render(<UserMenu />);
    expect(screen.getByText('Admin User')).toBeTruthy();
    expect(screen.getByText('admin')).toBeTruthy();
  });
  it('exposes the logout option when the account menu opens', () => {
    render(<UserMenu />);
    expect(openMenu()).toBeTruthy();
  });
  it('invokes the logout mutation', async () => {
    render(<UserMenu />);
    fireEvent.click(openMenu());
    await waitFor(() => expect(mocks.success).toHaveBeenCalledTimes(1));
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
  });
  it('disables the trigger and logout option while pending', () => {
    const view = render(<UserMenu />);
    openMenu();
    mocks.loading = true;
    view.rerender(<UserMenu />);
    const trigger = screen.getByRole<HTMLButtonElement>('button', { name: 'Open account menu' });
    expect(trigger.disabled).toBe(true);
    expect(trigger.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole<HTMLButtonElement>('menuitem', { name: 'Logging out...' }).disabled).toBe(true);
  });
  it('prevents duplicate clicks before pending state updates', async () => {
    const pending = deferred();
    mocks.mutateAsync.mockReturnValue(pending.promise);
    render(<UserMenu />);
    const item = openMenu();
    fireEvent.click(item);
    fireEvent.click(item);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    await act(async () => { mocks.status = 'unauthenticated'; pending.resolve({ serverRevocation: 'confirmed' }); });
  });
  it('shows success for confirmed server logout', async () => {
    render(<UserMenu />);
    fireEvent.click(openMenu());
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('Signed out successfully.'));
    expect(mocks.warning).not.toHaveBeenCalled();
  });
  it('shows warning for unconfirmed server logout', async () => {
    mockOutcome('unconfirmed');
    render(<UserMenu />);
    fireEvent.click(openMenu());
    await waitFor(() => expect(mocks.warning).toHaveBeenCalledWith('Signed out locally. Server logout could not be confirmed.'));
    expect(mocks.success).not.toHaveBeenCalled();
  });
  it('shows success when server revocation is not required', async () => {
    mockOutcome('not-required');
    render(<UserMenu />);
    fireEvent.click(openMenu());
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('Signed out successfully.'));
  });
  it('shows an error when session cleanup rejects', async () => {
    mocks.mutateAsync.mockRejectedValue(new Error('Cleanup failed'));
    render(<UserMenu />);
    fireEvent.click(openMenu());
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Session cleanup failed.'));
    expect(mocks.success).not.toHaveBeenCalled();
  });
  it('releases the submission guard after failure and allows retry', async () => {
    mocks.mutateAsync.mockRejectedValueOnce(new Error('Cleanup failed'));
    const view = render(<UserMenu />);
    const item = openMenu();
    fireEvent.click(item);
    await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(1));
    mocks.loading = false;
    view.rerender(<UserMenu />);
    fireEvent.click(item);
    await waitFor(() => expect(mocks.success).toHaveBeenCalledTimes(1));
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
  });
});
