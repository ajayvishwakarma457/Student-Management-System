import { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';

import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { ApiError } from '../../../utils/api-error';

interface LogoutAllDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
}

// Only display controlled text; never expose raw errors or server responses.
function failureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'UNAUTHORIZED':
        return 'Authentication required. Logout from all sessions was not confirmed.';
      case 'FORBIDDEN':
        return 'Logout from all sessions is not permitted for this session.';
      case 'RATE_LIMIT':
        return 'Too many requests. Please try again later.';
      case 'CONFLICT':
        return 'Another authentication operation is in progress or a conflict occurred. Please try again later.';
      case 'CANCELLED':
        return 'Your authentication session has changed. Please sign in again.';
      default:
        break;
    }
  }

  return 'Could not confirm logout from all sessions. Verify your session before retrying.';
}

function OpenLogoutAllDialog({
  onOpenChange,
  onConfirm,
}: Omit<LogoutAllDialogProps, 'open'>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Synchronous guard prevents duplicate clicks before React commits state.
  const requestPending = useRef(false);
  const closing = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function closeDialog() {
    // The controlled dialog also routes Escape, overlay and X here.
    if (requestPending.current || closing.current) return;
    closing.current = true;
    onOpenChange(false);
  }

  async function confirmLogoutAll() {
    if (!mounted.current || requestPending.current || closing.current) return;

    requestPending.current = true;
    setPending(true);
    setError(null);

    try {
      await onConfirm();

      if (mounted.current) {
        closing.current = true;
        onOpenChange(false);
      }
    } catch (failure: unknown) {
      // Stay open for an explicit retry or cancellation; do not report success.
      if (mounted.current) setError(failureMessage(failure));
    } finally {
      requestPending.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeDialog();
      }}
      title="Logout all sessions"
      description="Sign out of your account on all devices, including this one."
    >
      <div className="space-y-5" aria-busy={pending}>
        <div className="flex items-start gap-3 rounded-button border bg-background p-4">
          <ShieldAlert size={22} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-medium">You will need to sign in again.</p>
            <p className="text-sm text-muted">
              This will end all existing sessions for your account. Save any unfinished work before continuing.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-button border border-danger p-3 text-sm text-danger">
            {error}
          </p>
        )}

        {pending && (
          <p role="status" className="text-sm text-muted">
            Revoking sessions. Please wait.
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={pending} onClick={closeDialog}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={pending}
            onClick={() => { void confirmLogoutAll(); }}
          >
            {pending ? 'Logging out...' : 'Logout all sessions'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function LogoutAllDialog(props: LogoutAllDialogProps) {
  // External closure unmounts the dialog and discards any prior error/state.
  if (!props.open) return null;

  return (
    <OpenLogoutAllDialog
      onOpenChange={props.onOpenChange}
      onConfirm={props.onConfirm}
    />
  );
}
