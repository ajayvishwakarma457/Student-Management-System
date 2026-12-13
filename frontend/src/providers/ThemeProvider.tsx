import {
  useEffect,
  type ReactNode,
} from 'react';

import { useThemeStore } from '../stores/theme.store';

interface ThemeProviderProps {
  children: ReactNode;
}

export default function ThemeProvider({
  children,
}: ThemeProviderProps) {
  const theme = useThemeStore(
    (state) => state.theme
  );

  useEffect(() => {
    const root = document.documentElement;

    const mediaQuery = window.matchMedia(
      '(prefers-color-scheme: dark)'
    );

    function applyTheme() {
      const isDark =
        theme === 'dark' ||
        (
          theme === 'system' &&
          mediaQuery.matches
        );

      root.classList.toggle(
        'dark',
        isDark
      );
    }

    applyTheme();

    if (theme === 'system') {
      mediaQuery.addEventListener(
        'change',
        applyTheme
      );
    }

    return () => {
      mediaQuery.removeEventListener(
        'change',
        applyTheme
      );
    };
  }, [theme]);

  return <>{children}</>;
}