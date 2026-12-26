import { useRef, useState } from 'react';

import {
  ChevronDown,
  KeyRound,
  LogOut,
  ShieldAlert,
} from 'lucide-react';

import { toast } from 'sonner';

import { useAuthStore } from '../../stores';
import { useLogout } from '../../hooks/useLogout';
import { useChangePassword } from '../../hooks/useChangePassword';
import { useLogoutAll } from '../../hooks/useLogoutAll';
import { ChangePasswordDialog } from '../../features/auth/components/ChangePasswordDialog';
import { LogoutAllDialog } from '../../features/auth/components/LogoutAllDialog';
import { env } from '../../config/env';
import { tokenService } from '../../services/token.service';
import { ApiError } from '../../utils/api-error';
import type { ChangePasswordApiRequest } from '../../types/auth-api.types';

import {
  Avatar,
  Button,
  DropdownMenu,
} from '../../components/ui';

interface ConnectedDialogProps {
  sessionId: number;
  onOpenChange: (open: boolean) => void;
}

// Mount the mutation only when the dialog opens. Existing logout and mock
// account-menu behavior remain independent of this mutation.
function ConnectedChangePasswordDialog({
  sessionId,
  onOpenChange,
}: ConnectedDialogProps) {
  const { mutateAsync } = useChangePassword();

  async function handleSubmit(payload: ChangePasswordApiRequest) {
    // Bind the form to the session that opened it, not whichever user
    // happens to be signed in when the form is submitted.
    if (
      env.ENABLE_MOCK_AUTH ||
      tokenService.getSessionId() !== sessionId ||
      !tokenService.hasTokens() ||
      useAuthStore.getState().status !== 'authenticated'
    ) {
      throw new ApiError('Authentication session has changed.', 'CANCELLED');
    }

    const result = await mutateAsync(payload);

    // The mutation already performs local cleanup. Do not call logout again
    // or redirect manually; the existing protected route handles navigation.
    // Never show an old operation's success message to a newer login.
    if (
      result.success &&
      tokenService.getSessionId() === sessionId + 1 &&
      !tokenService.hasTokens() &&
      useAuthStore.getState().status === 'unauthenticated'
    ) {
      toast.success('Password changed successfully. Please sign in again.');
    }
  }

  return (
    <ChangePasswordDialog
      open
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
    />
  );
}

// Like the password mutation, mount this only when its dialog is open.
function ConnectedLogoutAllDialog({
  sessionId,
  onOpenChange,
}: ConnectedDialogProps) {
  const { mutateAsync } = useLogoutAll();

  async function handleConfirm() {
    // Pass the session that opened the confirmation, not the latest session.
    const result = await mutateAsync(sessionId);

    // The hook cleared the current session after backend confirmation.
    // Suppress a stale success notification if another login has since started.
    if (
      result.success &&
      tokenService.getSessionId() === sessionId + 1 &&
      !tokenService.hasTokens() &&
      useAuthStore.getState().status === 'unauthenticated'
    ) {
      toast.success('Logged out from all sessions successfully. Please sign in again.');
    }
  }

  return (
    <LogoutAllDialog
      open
      onOpenChange={onOpenChange}
      onConfirm={handleConfirm}
    />
  );
}

type AccountDialog = {
  kind: 'change-password' | 'logout-all';
  sessionId: number;
};

function belongsToCurrentSession(dialog: AccountDialog | null): dialog is AccountDialog {
  return (
    !env.ENABLE_MOCK_AUTH &&
    dialog !== null &&
    tokenService.getSessionId() === dialog.sessionId &&
    tokenService.hasTokens()
  );
}

export default function UserMenu() {
  const user = useAuthStore(
    (state) => state.user
  );

  const { mutateAsync, isPending: loading } = useLogout();
  const submittingRef = useRef(false);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const [accountDialog, setAccountDialog] = useState<AccountDialog | null>(null);
  // A synchronous ref prevents two actions before a React render commits.
  const dialogRef = useRef<AccountDialog | null>(null);

  const currentDialog = belongsToCurrentSession(accountDialog) ? accountDialog : null;
  const dialogOpen = currentDialog !== null;

  function openAccountDialog(kind: AccountDialog['kind']) {
    if (
      env.ENABLE_MOCK_AUTH ||
      loading ||
      submittingRef.current ||
      belongsToCurrentSession(dialogRef.current) ||
      !tokenService.hasTokens() ||
      useAuthStore.getState().status !== 'authenticated'
    ) {
      return;
    }

    const next = { kind, sessionId: tokenService.getSessionId() };
    dialogRef.current = next;
    setAccountDialog(next);
  }

  function handleDialogOpenChange(dialog: AccountDialog, open: boolean) {
    if (open || dialogRef.current !== dialog) return;

    dialogRef.current = null;
    setAccountDialog(null);

    // The dialog was opened via a dropdown rather than a Dialog.Trigger.
    // Restore focus on cancel, but not over a newly opened dialog or login.
    requestAnimationFrame(() => {
      if (
        dialogRef.current === null &&
        tokenService.getSessionId() === dialog.sessionId &&
        useAuthStore.getState().status === 'authenticated'
      ) {
        accountButtonRef.current?.focus();
      }
    });
  }

  async function handleLogout() {
    if (submittingRef.current || loading || belongsToCurrentSession(dialogRef.current)) return;

    submittingRef.current = true;

    try {
      const result = await mutateAsync();

      // Avoid notifications from an old logout in a newer session.
      if (useAuthStore.getState().status === 'authenticated') return;

      if (result.serverRevocation === 'unconfirmed') {
        toast.warning('Signed out locally. Server logout could not be confirmed.');
      } else {
        toast.success('Signed out successfully.');
      }
    } catch {
      toast.error('Session cleanup failed.');
    } finally {
      submittingRef.current = false;
    }
  }

  if (!user) return null;

  return (
    <>
      <DropdownMenu
        trigger={
          <Button
            ref={accountButtonRef}
            variant="ghost"
            disabled={loading}
            aria-busy={loading}
            aria-label="Open account menu"
            className="h-auto gap-3 px-2 py-1"
          >
            <Avatar
              name={user.name}
              className="size-9"
            />

            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium">
                {user.name}
              </p>

              <p className="text-xs text-muted">
                {user.role}
              </p>
            </div>

            <ChevronDown
              size={16}
              className="text-muted"
            />
          </Button>
        }
        items={[
          ...(!env.ENABLE_MOCK_AUTH
            ? [{
                id: 'change-password',
                label: 'Change password',
                icon: <KeyRound size={16} />,
                disabled: loading || dialogOpen || !tokenService.hasTokens(),
                onSelect: () => openAccountDialog('change-password'),
              }]
            : []),
          ...(!env.ENABLE_MOCK_AUTH
            ? [{
                id: 'logout-all',
                label: 'Logout all sessions',
                icon: <ShieldAlert size={16} />,
                destructive: true,
                disabled: loading || dialogOpen || !tokenService.hasTokens(),
                onSelect: () => openAccountDialog('logout-all'),
              }]
            : []),
          {
            id: 'logout',
            label: loading ? 'Logging out...' : 'Logout',
            icon: <LogOut size={16} />,
            destructive: true,
            disabled: loading || dialogOpen,
            onSelect: () => {
              void handleLogout();
            },
          },
        ]}
      />
      {currentDialog?.kind === 'change-password' && (
        <ConnectedChangePasswordDialog
          key={currentDialog.sessionId}
          sessionId={currentDialog.sessionId}
          onOpenChange={(open) => handleDialogOpenChange(currentDialog, open)}
        />
      )}
      {currentDialog?.kind === 'logout-all' && (
        <ConnectedLogoutAllDialog
          key={currentDialog.sessionId}
          sessionId={currentDialog.sessionId}
          onOpenChange={(open) => handleDialogOpenChange(currentDialog, open)}
        />
      )}
    </>
  );
}
