import { useState } from 'react';

import {
  GraduationCap,
  Menu,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';

import {
  useUIStore,
  useThemeStore,
  useAuthStore,
} from './stores';

import { ROLES } from './constants/roles';
import { env } from './config/env';

export default function App() {
  const sidebarCollapsed = useUIStore(
    (state) => state.sidebarCollapsed
  );

  const toggleSidebar = useUIStore(
    (state) => state.toggleSidebar
  );

  const theme = useThemeStore(
    (state) => state.theme
  );

  const setTheme = useThemeStore(
    (state) => state.setTheme
  );

  const user = useAuthStore(
    (state) => state.user
  );

  const mockLogin = useAuthStore(
    (state) => state.mockLogin
  );

  const logout = useAuthStore(
    (state) => state.logout
  );

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');

  async function runSessionAction(
    action: () => Promise<void>
  ) {
    setBusy(true);
    setError('');

    try {
      await action();
    } catch {
      setError('Session operation failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-background">

      <aside
        className={`hidden shrink-0 border-r bg-surface p-4 transition-all md:block ${
          sidebarCollapsed
            ? 'w-20'
            : 'w-64'
        }`}
      >
        <div className="flex items-center gap-3">
          <GraduationCap
            className="size-8 shrink-0 text-primary-600"
          />

          {!sidebarCollapsed && (
            <span className="font-bold">
              SMS
            </span>
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1 p-4 md:p-8">

        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">

          <div className="flex items-center gap-3">

            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="hidden rounded-button border bg-surface p-2 md:block"
            >
              <Menu size={20} />
            </button>

            <div>
              <h1 className="text-2xl font-bold">
                Student Management System
              </h1>

              <p className="text-sm text-muted">
                Zustand State Management
              </p>
            </div>

          </div>

          <div className="flex gap-2">

            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-label="Light theme"
              aria-pressed={theme === 'light'}
              className="rounded-button border bg-surface p-2"
            >
              <Sun size={20} />
            </button>

            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-label="Dark theme"
              aria-pressed={theme === 'dark'}
              className="rounded-button border bg-surface p-2"
            >
              <Moon size={20} />
            </button>

            <button
              type="button"
              onClick={() => setTheme('system')}
              aria-label="System theme"
              aria-pressed={theme === 'system'}
              className="rounded-button border bg-surface p-2"
            >
              <Monitor size={20} />
            </button>

          </div>

        </header>

        <div className="grid gap-4 lg:grid-cols-2">

          <section className="rounded-card border bg-surface p-6 shadow-card">

            <h2 className="mb-4 text-xl font-semibold">
              UI Store
            </h2>

            <p>
              Sidebar:
              {' '}
              {sidebarCollapsed
                ? 'Collapsed'
                : 'Expanded'}
            </p>

            <p className="mt-2">
              Theme: {theme}
            </p>

          </section>

          <section className="rounded-card border bg-surface p-6 shadow-card">

            <h2 className="mb-4 text-xl font-semibold">
              Authentication Store
            </h2>

            {user ? (
              <div className="space-y-3">

                <p>Name: {user.name}</p>

                <p>Email: {user.email}</p>

                <p>Role: {user.role}</p>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void runSessionAction(logout);
                  }}
                  className="rounded-button bg-danger px-4 py-2 text-white"
                >
                  Logout
                </button>

              </div>
            ) : env.ENABLE_MOCK_AUTH ? (
              <div className="flex flex-wrap gap-3">

                {Object.values(ROLES).map(
                  (role) => (
                    <button
                      key={role}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void runSessionAction(
                          () => mockLogin(role)
                        );
                      }}
                      className="rounded-button bg-primary-600 px-4 py-2 text-white"
                    >
                      Login as {role}
                    </button>
                  )
                )}

              </div>
            ) : (
              <p>
                Authentication is unavailable.
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="mt-3 text-danger"
              >
                {error}
              </p>
            )}

          </section>

        </div>

      </div>

    </main>
  );
}