import { useRef, useState } from 'react';

import {
  ChevronDown,
  KeyRound,
  LogOut,
} from 'lucide-react';

import { toast } from 'sonner';

import { useAuthStore } from '../../stores';
import { useLogout } from '../../hooks/useLogout';
import { useChangePassword } from '../../hooks/useChangePassword';
import { ChangePasswordDialog } from '../../features/auth/components/ChangePasswordDialog';
import { env } from '../../config/env';
import { tokenService } from '../../services/token.service';
import { ApiError } from '../../utils/api-error';
import type { ChangePasswordApiRequest } from '../../types/auth-api.types';

import {
  Avatar,
  Button,
  DropdownMenu,
} from '../../components/ui';

interface ConnectedChangePasswordDialogProps {
  sessionId: number;
  onOpenChange: (open: boolean) => void;
}

// Mount the mutation only when the dialog opens. Existing logout and mock
// account-menu behavior remain independent of this mutation.
function ConnectedChangePasswordDialog({
  sessionId,
  onOpenChange,
}: ConnectedChangePasswordDialogProps) {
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

export default function UserMenu() {
  const user = useAuthStore(
    (state) => state.user
  );

  const { mutateAsync, isPending: loading } = useLogout();
  const submittingRef = useRef(false);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const [passwordSessionId, setPasswordSessionId] = useState<number | null>(null);

  const passwordDialogOpen =
    !env.ENABLE_MOCK_AUTH &&
    passwordSessionId !== null &&
    tokenService.getSessionId() === passwordSessionId &&
    tokenService.hasTokens();

  function openChangePassword() {
    if (
      env.ENABLE_MOCK_AUTH ||
      loading ||
      submittingRef.current ||
      passwordDialogOpen ||
      !tokenService.hasTokens() ||
      useAuthStore.getState().status !== 'authenticated'
    ) {
      return;
    }

    setPasswordSessionId(tokenService.getSessionId());
  }

  function handlePasswordDialogOpenChange(open: boolean) {
    if (open) return;

    setPasswordSessionId(null);

    // The dialog was opened from a dropdown rather than a Dialog.Trigger.
    // Restore keyboard focus after its portal has been removed on cancellation.
    const sessionId = passwordSessionId;
    requestAnimationFrame(() => {
      if (
        tokenService.getSessionId() === sessionId &&
        useAuthStore.getState().status === 'authenticated'
      ) {
        accountButtonRef.current?.focus();
      }
    });
  }

  async function handleLogout() {
    if (submittingRef.current || loading || passwordDialogOpen) return;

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
                disabled: loading || passwordDialogOpen || !tokenService.hasTokens(),
                onSelect: openChangePassword,
              }]
            : []),
          {
            id: 'logout',
            label: loading ? 'Logging out...' : 'Logout',
            icon: <LogOut size={16} />,
            destructive: true,
            disabled: loading || passwordDialogOpen,
            onSelect: () => {
              void handleLogout();
            },
          },
        ]}
      />
      {passwordDialogOpen && passwordSessionId !== null && (
        <ConnectedChangePasswordDialog
          key={passwordSessionId}
          sessionId={passwordSessionId}
          onOpenChange={handlePasswordDialogOpenChange}
        />
      )}
    </>
  );
}
