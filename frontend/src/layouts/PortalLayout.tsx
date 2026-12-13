import { useState } from 'react';

import {
  NavLink,
  Outlet,
} from 'react-router-dom';

import {
  GraduationCap,
  LogOut,
} from 'lucide-react';

import { useAuthStore } from '../stores';

import { ROLE_HOME } from '../constants/routes';

export default function PortalLayout() {
  const user = useAuthStore(
    (state) => state.user
  );

  const logout = useAuthStore(
    (state) => state.logout
  );

  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);

    try {
      await logout('logout');
    } catch {
      console.error(
        'Session cleanup failed.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">

      <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-surface p-4">

        <div className="flex items-center gap-3">

          <GraduationCap
            className="size-8 text-primary-600"
          />

          <div>
            <h1 className="font-bold">
              Student Management System
            </h1>

            <p className="text-sm text-muted">
              {user.role} Portal
            </p>
          </div>

        </div>

        <div className="flex items-center gap-3">

          <span className="text-sm">
            {user.name}
          </span>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void handleLogout();
            }}
            className="flex items-center gap-2 rounded-button border px-3 py-2"
          >
            <LogOut size={16} />

            {busy
              ? 'Signing out...'
              : 'Logout'}
          </button>

        </div>

      </header>

      <nav className="border-b bg-surface p-4">

        <NavLink
          to={ROLE_HOME[user.role]}
          className={({ isActive }) =>
            isActive
              ? 'font-semibold text-primary-600'
              : 'text-muted'
          }
        >
          Dashboard
        </NavLink>

      </nav>

      <main className="p-4 md:p-8">
        <Outlet />
      </main>

    </div>
  );
}