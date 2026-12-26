import { useRef } from 'react';

import {
  ChevronDown,
  LogOut,
} from 'lucide-react';

import { toast } from 'sonner';

import { useAuthStore } from '../../stores';
import { useLogout } from '../../hooks/useLogout';

import {
  Avatar,
  Button,
  DropdownMenu,
} from '../../components/ui';

export default function UserMenu() {
  const user = useAuthStore(
    (state) => state.user
  );

  const { mutateAsync, isPending: loading } = useLogout();
  const submittingRef = useRef(false);

  async function handleLogout() {
    if (submittingRef.current || loading) return;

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
    <DropdownMenu
      trigger={
        <Button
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
        {
          id: 'logout',
          label: loading ? 'Logging out...' : 'Logout',
          icon: <LogOut size={16} />,
          destructive: true,
          disabled: loading,
          onSelect: () => {
            void handleLogout();
          },
        },
      ]}
    />
  );
}