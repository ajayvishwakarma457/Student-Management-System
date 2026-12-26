import { useState } from 'react';
import { act, configure, fireEvent, getConfig, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeAll, afterAll } from 'vitest';
import { LogoutAllDialog } from '../../src/features/auth/components/LogoutAllDialog';
import { ApiError } from '../../src/utils/api-error';

const previousTimeout = getConfig().asyncUtilTimeout;
beforeAll(() => configure({ asyncUtilTimeout: 10000 }));
afterAll(() => configure({ asyncUtilTimeout: previousTimeout }));

function Harness({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const [open, setOpen] = useState(true);
  return <>
    <button type="button" onClick={() => setOpen(true)}>Open logout all</button>
    <LogoutAllDialog open={open} onOpenChange={setOpen} onConfirm={onConfirm} />
  </>;
}
const dialog = () => screen.getByRole('dialog', { name: 'Logout all sessions' });
const confirm = () => screen.getByRole('button', { name: 'Logout all sessions' });
const cancel = () => screen.getByRole('button', { name: 'Cancel' });
function deferred() {
  let finish!: () => void;
  const promise = new Promise<void>((r) => { finish = r; });
  return { promise, finish };
}
describe('LogoutAllDialog (isolated UI)', { timeout: 30000 }, () => {
  it('renders no UI and performs no operation when closed', () => {
    const submit = vi.fn(async () => {});
    const change = vi.fn();
    render(<LogoutAllDialog open={false} onConfirm={submit} onOpenChange={change} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
  });

  it('shows the all-device warning and does not submit on open', () => {
    const submit = vi.fn(async () => {});
    render(<Harness onConfirm={submit} />);
    expect(dialog()).toBeInTheDocument();
    expect(screen.getByText('You will need to sign in again.')).toBeInTheDocument();
    expect(screen.getByText('Sign out of your account on all devices, including this one.')).toBeInTheDocument();
    expect(confirm()).toBeEnabled();
    expect(cancel()).toBeEnabled();
    expect(confirm()).not.toHaveFocus();
    expect(submit).not.toHaveBeenCalled();
  });

  it.each(['Cancel', 'Close dialog', 'Escape'])('dismisses using %s without calling API', async (action) => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => {});
    render(<Harness onConfirm={submit} />);
    if (action === 'Escape') await user.keyboard('{Escape}');
    else await user.click(screen.getByRole('button', { name: action }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it('closes after successful confirmation, with no arguments to the callback', async () => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => {});
    render(<Harness onConfirm={submit} />);
    await user.click(confirm());
    expect(submit).toHaveBeenCalledExactlyOnceWith();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('blocks repeat clicks and dismissal during an outstanding request', async () => {
    const user = userEvent.setup({ delay: null });
    const gate = deferred();
    const submit = vi.fn(() => gate.promise);
    render(<Harness onConfirm={submit} />);
    // Two rapid clicks in one batched act exercise the synchronous guard.
    act(() => { fireEvent.click(confirm()); fireEvent.click(confirm()); });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(cancel()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Logging out...' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Revoking sessions');
    await user.keyboard('{Escape}');
    expect(dialog()).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(dialog()).toBeInTheDocument();
    expect(submit).toHaveBeenCalledTimes(1);
    await act(async () => { gate.finish(); await gate.promise; });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    [new ApiError('secret response', 'UNAUTHORIZED', 401), 'Authentication required. Logout from all sessions was not confirmed.'],
    [new ApiError('secret response', 'FORBIDDEN', 403), 'Logout from all sessions is not permitted for this session.'],
    [new ApiError('secret response', 'RATE_LIMIT', 429), 'Too many requests. Please try again later.'],
    [new ApiError('secret response', 'CONFLICT', 409), 'Another authentication operation is in progress or a conflict occurred. Please try again later.'],
    [new ApiError('secret response', 'CANCELLED'), 'Your authentication session has changed. Please sign in again.'],
    [new Error('secret response'), 'Could not confirm logout from all sessions. Verify your session before retrying.'],
  ])('renders a safe failure message: %s', async (failure, message) => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => { throw failure; });
    render(<Harness onConfirm={submit} />);
    await user.click(confirm());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByText('secret response')).not.toBeInTheDocument();
    expect(dialog()).toBeInTheDocument();
    expect(confirm()).toBeEnabled();
    expect(cancel()).toBeEnabled();
  });

  it('allows intentional retry after a failure', async () => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('server')).mockResolvedValueOnce(undefined);
    render(<Harness onConfirm={submit} />);
    await user.click(confirm());
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(confirm());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(submit).toHaveBeenCalledTimes(2);
  });

  it('discards previous error when reopened', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness onConfirm={vi.fn(async () => { throw new Error('secret'); })} />);
    await user.click(confirm());
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(cancel());
    await user.click(screen.getByRole('button', { name: 'Open logout all' }));
    expect(dialog()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not display a late failure in a newly opened dialog', async () => {
    const user = userEvent.setup({ delay: null });
    let fail!: (reason: Error) => void;
    const pending = new Promise<void>((_, reject) => { fail = reject; });
    const submit = vi.fn(() => pending);
    const nextSubmit = vi.fn(async () => {});
    const onOpenChange = vi.fn();
    const { rerender } = render(<LogoutAllDialog open onConfirm={submit} onOpenChange={onOpenChange} />);
    await user.click(confirm());
    rerender(<LogoutAllDialog open={false} onConfirm={submit} onOpenChange={onOpenChange} />);
    rerender(<LogoutAllDialog open onConfirm={nextSubmit} onOpenChange={onOpenChange} />);
    await act(async () => { fail(new Error('old response')); await pending.catch(() => undefined); });
    expect(dialog()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(confirm()).toBeEnabled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(nextSubmit).not.toHaveBeenCalled();
  });

  it('does not call a stale callback when externally unmounted during a request', async () => {
    const user = userEvent.setup({ delay: null });
    const gate = deferred();
    const submit = vi.fn(() => gate.promise);
    const onOpenChange = vi.fn();
    const { rerender } = render(<LogoutAllDialog open onConfirm={submit} onOpenChange={onOpenChange} />);
    await user.click(confirm());
    rerender(<LogoutAllDialog open={false} onConfirm={submit} onOpenChange={onOpenChange} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await act(async () => { gate.finish(); await gate.promise; });
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
