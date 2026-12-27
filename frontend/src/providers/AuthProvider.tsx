import {
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { useAuthStore } from '../stores';

import { browserSessionService } from '../services/browser-session.service';
import { browserAuthCoordinator } from '../services/browser-auth-coordinator.service';
import PageLoader from '../components/common/PageLoader';
import { env } from '../config/env';

import {
  AUTH_CONFIG,
} from '../constants/auth';

interface AuthProviderProps {
  children: ReactNode;
}

export default function AuthProvider({
  children,
}: AuthProviderProps) {
  const checkSession = useAuthStore(
    (state) => state.checkSession
  );

  const [ready, setReady] = useState(env.ENABLE_MOCK_AUTH);
  const status = useAuthStore((state) => state.status);

  useEffect(() => {
    if (env.ENABLE_MOCK_AUTH) return;
    let mounted = true;
    const unsubscribe = browserAuthCoordinator.subscribe(() => browserSessionService.reconcile());
    const reconcile = () => browserSessionService.reconcile();
    window.addEventListener('focus', reconcile);
    document.addEventListener('visibilitychange', reconcile);
    void browserSessionService.restore().finally(() => {
      if (mounted) setReady(true);
    });
    return () => {
      mounted = false;
      unsubscribe();
      window.removeEventListener('focus', reconcile);
      document.removeEventListener('visibilitychange', reconcile);
    };
  }, []);

  useEffect(() => {
    if (!env.ENABLE_MOCK_AUTH) {
      return;
    }

    function validateSession() {
      void checkSession().catch(() => {
        console.error(
          'Session cleanup failed.'
        );
      });
    }

    validateSession();

    const intervalId = window.setInterval(
      validateSession,
      AUTH_CONFIG.SESSION_CHECK_INTERVAL
    );

    window.addEventListener(
      'focus',
      validateSession
    );

    document.addEventListener(
      'visibilitychange',
      validateSession
    );

    return () => {
      window.clearInterval(intervalId);

      window.removeEventListener(
        'focus',
        validateSession
      );

      document.removeEventListener(
        'visibilitychange',
        validateSession
      );
    };
  }, [checkSession]);

  if (!ready || status === 'restoring') return <PageLoader />;

  if (status === 'restore-error') return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Unable to restore your session</h1>
      <p className="text-sm text-muted">Check your connection and try again.</p>
      <button type="button" className="rounded-lg bg-primary-600 px-4 py-2 text-white"
        onClick={() => void browserSessionService.restore()}>Try again</button>
    </main>
  );

  return <>{children}</>;
}