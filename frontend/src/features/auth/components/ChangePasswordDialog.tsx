import { useEffect, useId, useRef, useState } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';

import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { FormField } from '../../../components/forms/FormField';
import { ApiError } from '../../../utils/api-error';

import type { ChangePasswordApiRequest } from '../../../types/auth-api.types';
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '../schemas/change-password.schema';

interface ChangePasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: ChangePasswordApiRequest) => Promise<void>;
}

interface PasswordFieldProps {
  label: string;
  autoComplete: 'current-password' | 'new-password';
  registration: UseFormRegisterReturn;
  visible: boolean;
  onVisibilityChange: (visible: boolean) => void;
  disabled: boolean;
  error?: string;
  description?: string;
}

const emptyValues: ChangePasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

function PasswordField({
  label,
  autoComplete,
  registration,
  visible,
  onVisibilityChange,
  disabled,
  error,
  description,
}: PasswordFieldProps) {
  const id = useId();
  const describedBy = [
    description ? `${id}-description` : undefined,
    error ? `${id}-error` : undefined,
  ].filter(Boolean).join(' ');

  return (
    <FormField
      id={id}
      label={label}
      required
      error={error}
      description={description}
    >
      <div className="relative">
        <Input
          {...registration}
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={disabled}
          invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className="h-11 pr-12"
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-controls={id}
          onClick={() => onVisibilityChange(!visible)}
          className="absolute inset-y-0 right-2 flex w-9 items-center justify-center rounded-button text-muted hover:text-primary-600 focus-visible:outline-2 focus-visible:outline-primary-600 disabled:opacity-50"
        >
          {visible
            ? <EyeOff size={18} aria-hidden="true" />
            : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </FormField>
  );
}

// Do not render arbitrary server response text or credential-bearing errors.
function failureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'VALIDATION_ERROR':
        return 'Check your current password and the new password requirements.';
      case 'UNAUTHORIZED':
        return 'Current password is incorrect or your session is no longer valid.';
      case 'FORBIDDEN':
        return 'Password change is not permitted for this session.';
      case 'RATE_LIMIT':
        return 'Too many requests. Please try again later.';
      case 'CONFLICT':
        return 'Another authentication operation is in progress or a conflict occurred.';
      case 'CANCELLED':
        return 'Your authentication session has changed. Please sign in again.';
      case 'NETWORK_ERROR':
      case 'TIMEOUT':
      case 'SERVER_ERROR':
      default:
        return 'Could not confirm the password change. Sign in again to verify before retrying.';
    }
  }

  return 'Could not confirm the password change. Sign in again to verify before retrying.';
}

const hiddenPasswords = {
  currentPassword: false,
  newPassword: false,
  confirmPassword: false,
};

function OpenChangePasswordDialog({
  onOpenChange,
  onSubmit,
}: Omit<ChangePasswordDialogProps, 'open'>) {
  const [visibility, setVisibility] = useState(hiddenPasswords);
  const [pending, setPending] = useState(false);
  const requestPending = useRef(false);
  const mounted = useRef(true);
  const closing = useRef(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    clearErrors,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: emptyValues,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const busy = pending || isSubmitting;

  function closeDialog() {
    if (requestPending.current || isSubmitting) return;

    closing.current = true;
    reset(emptyValues);
    setVisibility(hiddenPasswords);
    onOpenChange(false);
  }

  async function submit(values: ChangePasswordFormValues) {
    if (!mounted.current || closing.current || requestPending.current) return;

    requestPending.current = true;
    setPending(true);
    setVisibility(hiddenPasswords);
    clearErrors('root');

    try {
      // Only the two backend contract fields leave the form.
      await onSubmit({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      if (mounted.current) {
        closing.current = true;
        reset(emptyValues);
        onOpenChange(false);
      }
    } catch (error: unknown) {
      if (mounted.current) {
        reset(emptyValues);
        setError('root', { message: failureMessage(error) });
      }
    } finally {
      requestPending.current = false;
      if (mounted.current) setPending(false);
    }
  }

  function show(field: keyof ChangePasswordFormValues, value: boolean) {
    setVisibility((previous) => ({ ...previous, [field]: value }));
  }

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeDialog();
      }}
      title="Change password"
      description="Update the password for your account."
    >
      <form
        noValidate
        aria-busy={busy}
        onSubmit={(event) => {
          void handleSubmit(submit)(event);
        }}
        className="space-y-5"
      >
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          registration={register('currentPassword')}
          visible={visibility.currentPassword}
          onVisibilityChange={(value) => show('currentPassword', value)}
          disabled={busy}
          error={errors.currentPassword?.message}
        />

        <PasswordField
          label="New password"
          autoComplete="new-password"
          registration={register('newPassword')}
          visible={visibility.newPassword}
          onVisibilityChange={(value) => show('newPassword', value)}
          disabled={busy}
          error={errors.newPassword?.message}
          description="Use at least 12 characters, up to 72 UTF-8 bytes."
        />

        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          registration={register('confirmPassword')}
          visible={visibility.confirmPassword}
          onVisibilityChange={(value) => show('confirmPassword', value)}
          disabled={busy}
          error={errors.confirmPassword?.message}
        />

        <div className="flex items-start gap-3 rounded-button border bg-background p-3">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-primary-600" aria-hidden="true" />
          <p className="text-sm text-muted">
            Changing your password will sign you out. You will need to sign in again with your new password.
          </p>
        </div>

        {errors.root?.message && (
          <p
            role="alert"
            className="rounded-button border border-danger p-3 text-sm text-danger"
          >
            {errors.root.message}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={closeDialog}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {busy ? 'Changing password...' : 'Change password'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ChangePasswordDialog(props: ChangePasswordDialogProps) {
  // Unmount the form whenever the dialog is closed, including external
  // closure, so reopening never restores credentials or visibility state.
  if (!props.open) return null;

  return (
    <OpenChangePasswordDialog
      onOpenChange={props.onOpenChange}
      onSubmit={props.onSubmit}
    />
  );
}
