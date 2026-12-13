import { create } from 'zustand';
import {
  devtools,
  persist,
} from 'zustand/middleware';

import { env } from '../config/env';

interface UIState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
}

interface UIActions {
  toggleSidebar: () => void;

  setSidebarCollapsed: (
    collapsed: boolean
  ) => void;

  toggleMobileSidebar: () => void;

  closeMobileSidebar: () => void;

  reset: () => void;
}

type UIStore = UIState & UIActions;

const initialState: UIState = {
  sidebarCollapsed: false,
  mobileSidebarOpen: false,
};

export const useUIStore = create<UIStore>()(
  devtools(
    persist(
      (set) => ({
        ...initialState,

        toggleSidebar: () =>
          set((state) => ({
            sidebarCollapsed:
              !state.sidebarCollapsed,
          })),

        setSidebarCollapsed: (collapsed) =>
          set({
            sidebarCollapsed: collapsed,
          }),

        toggleMobileSidebar: () =>
          set((state) => ({
            mobileSidebarOpen:
              !state.mobileSidebarOpen,
          })),

        closeMobileSidebar: () =>
          set({
            mobileSidebarOpen: false,
          }),

        reset: () => set(initialState),
      }),

      {
        name: 'sms-ui-storage',

        version: 1,

        partialize: (state) => ({
          sidebarCollapsed:
            state.sidebarCollapsed,
        }),
      }
    ),

    {
      name: 'SMS UI Store',
      enabled: env.IS_DEVELOPMENT,
    }
  )
);