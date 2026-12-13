import {
  useEffect,
  type ReactNode,
} from 'react';

import { useAuthStore } from '../stores';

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

  return <>{children}</>;
}