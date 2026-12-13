import type { ReactNode } from 'react';

import * as Menu from '@radix-ui/react-dropdown-menu';

import { cn } from '../../utils/cn';

interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  destructive?: boolean;
  onSelect: () => void;
}

interface DropdownMenuProps {
  trigger: ReactNode;
  items: readonly MenuItem[];
}

export function DropdownMenu({
  trigger,
  items,
}: DropdownMenuProps) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        {trigger}
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-40 rounded-card border bg-surface p-1 shadow-lg"
        >
          {items.map((item) => (
            <Menu.Item
              key={item.id}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-button px-3 py-2 text-sm outline-none data-highlighted:bg-background data-disabled:opacity-50',
                item.destructive && 'text-danger'
              )}
            >
              {item.icon}
              {item.label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}