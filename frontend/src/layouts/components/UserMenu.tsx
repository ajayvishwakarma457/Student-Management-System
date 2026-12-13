import { useState } from 'react';

import {
  ChevronDown,
  LogOut,
} from 'lucide-react';

import { toast } from 'sonner';

import { useAuthStore } from '../../stores';

import {
  Avatar,
  Button,
  DropdownMenu,
} from '../../components/ui';

export default function UserMenu() {
  const user = useAuthStore(
    (state) => state.user
  );

  const logout = useAuthStore(
    (state) => state.logout
  );

  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (loading) return;

    setLoading(true);

    try {
      await logout('logout');

      toast.success('Signed out successfully.');
    } catch {
      toast.error('Session cleanup failed.');
    } finally {
      setLoading(false);
    }
  }

  if (!user) return null;

  return (
    <DropdownMenu
      trigger={
        <Button
          variant="ghost"
          disabled={loading}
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
          label: 'Logout',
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