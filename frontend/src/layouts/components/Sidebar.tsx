import { NavLink } from 'react-router-dom';

import {
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

import { NAVIGATION } from '../../constants/navigation';
import type { Role } from '../../constants/roles';

import { cn } from '../../utils/cn';

interface SidebarProps {
  role: Role;
  collapsed?: boolean;
  mobile?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
}

export default function Sidebar({
  role,
  collapsed = false,
  mobile = false,
  onToggle,
  onNavigate,
}: SidebarProps) {
  const groups = NAVIGATION[role];

  return (
    <aside
      className={cn(
        'flex h-full shrink-0 flex-col border-r bg-surface',
        'transition-[width] duration-200',
        mobile
          ? 'w-full'
          : collapsed
            ? 'w-20'
            : 'w-64'
      )}
    >
      <div
        className={cn(
          'flex h-16 shrink-0 items-center gap-3 border-b px-4',
          collapsed && 'justify-center px-2'
        )}
      >
        <GraduationCap
          className="size-8 shrink-0 text-primary-600"
        />

        {!collapsed && (
          <div className="min-w-0">
            <p className="font-bold">
              SMS
            </p>

            <p className="text-xs text-muted">
              {role} Portal
            </p>
          </div>
        )}
      </div>

      <nav
        aria-label={`${role} navigation`}
        className="flex-1 space-y-6 overflow-y-auto p-3"
      >
        {groups.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted">
                {group.title}
              </p>
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                const itemClassName = cn(
                  'flex min-h-10 items-center gap-3 rounded-button px-3 py-2 text-sm',
                  collapsed && 'justify-center px-2'
                );

                if (!item.enabled) {
                  return (
                    <span
                      key={item.path}
                      aria-disabled="true"
                      aria-label={`${item.label}, coming soon`}
                      title={`${item.label} — Coming soon`}
                      className={cn(
                        itemClassName,
                        'cursor-not-allowed text-muted opacity-50'
                      )}
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-5 shrink-0"
                      />

                      {!collapsed && item.label}
                    </span>
                  );
                }

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    title={item.label}
                    aria-label={item.label}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        itemClassName,
                        isActive
                          ? 'bg-primary-600 font-medium text-white'
                          : 'text-muted hover:bg-background hover:text-foreground'
                      )
                    }
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-5 shrink-0"
                    />

                    {!collapsed && item.label}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!mobile && (
        <div className="border-t p-3">
          <button
            type="button"
            onClick={onToggle}
            aria-label={
              collapsed
                ? 'Expand sidebar'
                : 'Collapse sidebar'
            }
            className="flex w-full items-center justify-center gap-2 rounded-button p-3 text-sm text-muted hover:bg-background"
          >
            {collapsed ? (
              <PanelLeftOpen size={20} />
            ) : (
              <>
                <PanelLeftClose size={20} />
                Collapse Sidebar
              </>
            )}
          </button>
        </div>
      )}
    </aside>
  );
}