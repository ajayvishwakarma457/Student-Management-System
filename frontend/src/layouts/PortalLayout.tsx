import {
  useEffect,
  useRef,
  useState,
} from 'react';

import { Outlet } from 'react-router-dom';

import type { Role } from '../constants/roles';

import { useAuthStore, useUIStore } from '../stores';

import Sidebar from './components/Sidebar';
import MobileSidebar from './components/MobileSidebar';
import Header from './components/Header';
import Breadcrumbs from './components/Breadcrumbs';

interface PortalLayoutProps {
  role: Role;
}

export default function PortalLayout({
  role,
}: PortalLayoutProps) {
  const user = useAuthStore(
    (state) => state.user
  );

  const collapsed = useUIStore(
    (state) => state.sidebarCollapsed
  );

  const toggleSidebar = useUIStore(
    (state) => state.toggleSidebar
  );

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const menuButtonRef =
    useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      '(min-width: 1024px)'
    );

    function handleResize(
      event: MediaQueryListEvent
    ) {
      if (event.matches) {
        setMobileOpen(false);
      }
    }

    mediaQuery.addEventListener(
      'change',
      handleResize
    );

    return () => {
      mediaQuery.removeEventListener(
        'change',
        handleResize
      );
    };
  }, []);

  if (!user || user.role !== role) {
    return null;
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background">

      <a
        href="#main-content"
        className="sr-only z-[100] rounded-button bg-primary-600 p-3 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <div className="hidden shrink-0 lg:block">
        <Sidebar
          role={role}
          collapsed={collapsed}
          onToggle={toggleSidebar}
        />
      </div>

      {/* Mobile navigation */}
      <MobileSidebar
        role={role}
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          menuButtonRef.current?.focus();
        }}
      />

      {/* Main application area */}
      <div className="flex min-w-0 flex-1 flex-col">

        <Header
          role={role}
          mobileMenuOpen={mobileOpen}
          onMenuClick={() => setMobileOpen(true)}
          menuButtonRef={menuButtonRef}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6 lg:p-8"
        >
          <Breadcrumbs role={role} />

          <Outlet />
        </main>

      </div>

    </div>
  );
}