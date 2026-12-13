import type { Ref } from 'react';

import { Menu } from 'lucide-react';

import type { Role } from '../../constants/roles';

import { Button } from '../../components/ui';

import ThemeSwitcher from './ThemeSwitcher';
import UserMenu from './UserMenu';

interface HeaderProps {
  role: Role;
  mobileMenuOpen: boolean;
  onMenuClick: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
}

export default function Header({
  role,
  mobileMenuOpen,
  onMenuClick,
  menuButtonRef,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b bg-surface px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          ref={menuButtonRef}
          variant="ghost"
          className="size-10 p-0 lg:hidden"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          aria-haspopup="dialog"
        >
          <Menu size={22} />
        </Button>

        <div className="min-w-0">
          <p className="truncate font-semibold">
            Student Management System
          </p>

          <p className="text-xs capitalize text-muted">
            {role.toLowerCase()} Portal
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <ThemeSwitcher />

        <div className="h-8 border-l" />

        <UserMenu />
      </div>
    </header>
  );
}