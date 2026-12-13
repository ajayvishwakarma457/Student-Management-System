import { create } from 'zustand';

import {
  devtools,
  persist,
} from 'zustand/middleware';

import { env } from '../config/env';

export type Theme =
  | 'light'
  | 'dark'
  | 'system';

interface ThemeStore {
  theme: Theme;

  setTheme: (theme: Theme) => void;

  reset: () => void;
}

export const useThemeStore =
  create<ThemeStore>()(
    devtools(
      persist(
        (set) => ({
          theme: 'system',

          setTheme: (theme) =>
            set({ theme }),

          reset: () =>
            set({ theme: 'system' }),
        }),

        {
          name: 'sms-theme-storage',

          version: 1,

          partialize: (state) => ({
            theme: state.theme,
          }),
        }
      ),

      {
        name: 'SMS Theme Store',
        enabled: env.IS_DEVELOPMENT,
      }
    )
  );