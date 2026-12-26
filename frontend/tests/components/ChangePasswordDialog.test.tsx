import { useState } from 'react';
import { act, configure, fireEvent, getConfig, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ChangePasswordDialog } from '../../src/features/auth/components/ChangePasswordDialog';
import { ApiError } from '../../src/utils/api-error';
import type { ChangePasswordApiRequest } from '../../src/types/auth-api.types';

function Harness({ onSubmit }: { onSubmit: (payload: ChangePasswordApiRequest) => Promise<void> }) {
  const [open, setOpen] = useState(true);
  return <>
    <button type="button" onClick={() => setOpen(true)}>Open change password</button>
    <ChangePasswordDialog open={open} onOpenChange={setOpen} onSubmit={onSubmit} />
  </>;
}

const currentInput = () => screen.getByLabelText(/^Current password/i, { selector: 'input' });
const newInput = () => screen.getByLabelText(/^New password/i, { selector: 'input' });
const confirmInput = () => screen.getByLabelText(/^Confirm new password/i, { selector: 'input' });

async function fill(user: ReturnType<typeof userEvent.setup>, confirm = 'new-password-123') {
  await user.type(currentInput(), 'old-password');
  await user.type(newInput(), 'new-password-123');
  await user.type(confirmInput(), confirm);
}

describe('ChangePasswordDialog (isolated UI)', { timeout: 30000 }, () => {
  const previousTimeout = getConfig().asyncUtilTimeout;
  beforeAll(() => configure({ asyncUtilTimeout: 10000 }));
  afterAll(() => configure({ asyncUtilTimeout: previousTimeout }));
  it('renders labelled masked fields with correct autocomplete', () => {
    render(<Harness onSubmit={vi.fn(async () => {})} />);
    expect(screen.getByRole('dialog', { name: 'Change password' })).toBeInTheDocument();
    for (const input of [currentInput(), newInput(), confirmInput()]) {
      expect(input).toHaveAttribute('type', 'password');
    }
    expect(currentInput()).toHaveAttribute('autocomplete', 'current-password');
    expect(newInput()).toHaveAttribute('autocomplete', 'new-password');
    expect(confirmInput()).toHaveAttribute('autocomplete', 'new-password');
  });

  it('shows and hides fields independently', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness onSubmit={vi.fn(async () => {})} />);
    await user.click(screen.getByRole('button', { name: 'Show current password' }));
    expect(currentInput()).toHaveAttribute('type', 'text');
    expect(newInput()).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Hide current password' }));
    expect(currentInput()).toHaveAttribute('type', 'password');
  });

  it('rejects empty fields and does not call submit', async () => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => {});
    render(<Harness onSubmit={submit} />);
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Current password is required.')).toBeInTheDocument();
    expect(screen.getByText('New password must be at least 12 characters.')).toBeInTheDocument();
    expect(screen.getByText('Confirm your new password.')).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it('rejects mismatched confirmation', async () => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => {});
    render(<Harness onSubmit={submit} />);
    await fill(user, 'another-password');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it.each([
    { current: 'old-password', next: 'short', message: 'New password must be at least 12 characters.' },
    { current: 'same-password-123', next: 'same-password-123', message: 'New password must differ from current password.' },
    { current: 'old-password', next: 'é'.repeat(37), message: 'New password must not exceed 72 UTF-8 bytes.' },
  ])('rejects invalid new password: $message', async ({ current, next, message }) => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => {});
    render(<Harness onSubmit={submit} />);
    fireEvent.change(currentInput(), { target: { value: current } });
    fireEvent.change(newInput(), { target: { value: next } });
    fireEvent.change(confirmInput(), { target: { value: next } });
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(newInput()).toHaveAttribute('aria-invalid', 'true');
    expect(submit).not.toHaveBeenCalled();
  });

  it('submits only the API fields, closes and resets values on reopen', async () => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => {});
    render(<Harness onSubmit={submit} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(submit).toHaveBeenCalledExactlyOnceWith({
      currentPassword: 'old-password',
      newPassword: 'new-password-123',
    });
    await user.click(screen.getByRole('button', { name: 'Open change password' }));
    expect(currentInput()).toHaveValue('');
    expect(newInput()).toHaveValue('');
    expect(confirmInput()).toHaveValue('');
  });

  it('clears passwords and displays a safe error on failure', async () => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => { throw new ApiError('secret value', 'UNAUTHORIZED', 401); });
    render(<Harness onSubmit={submit} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Current password is incorrect or your session is no longer valid.')).toBeInTheDocument();
    expect(screen.queryByText('secret value')).not.toBeInTheDocument();
    expect(currentInput()).toHaveValue('');
    expect(newInput()).toHaveValue('');
    expect(confirmInput()).toHaveValue('');
  });

  it('discards typed values and visibility when cancelled', async () => {
    const user = userEvent.setup({ delay: null });
    const submit = vi.fn(async () => {});
    render(<Harness onSubmit={submit} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Show new password' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Open change password' }));
    expect(newInput()).toHaveValue('');
    expect(newInput()).toHaveAttribute('type', 'password');
    expect(submit).not.toHaveBeenCalled();
  });

  it('prevents dismissal and duplicate submissions while the callback is pending', async () => {
    const user = userEvent.setup({ delay: null });
    let resolve!: () => void;
    const submit = vi.fn(() => new Promise<void>((r) => { resolve = r; }));
    render(<Harness onSubmit={submit} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(currentInput()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Changing password...' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // Exercise the submit handler directly as well as disabled UI controls.
    const form = currentInput().closest('form');
    expect(form).not.toBeNull();
    await act(async () => { fireEvent.submit(form!); });
    expect(submit).toHaveBeenCalledTimes(1);
    await act(async () => resolve());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
