
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from 'vitest';

import { useUIStore } from
  '../../src/stores/ui.store';

const STORAGE_KEY = 'sms-ui-storage';

const getState = () => useUIStore.getState();

describe('UI store', () => {
  beforeEach(() => {
    getState().reset();
    localStorage.removeItem(STORAGE_KEY);
  });

  afterEach(() => {
    getState().reset();
    localStorage.removeItem(STORAGE_KEY);
  });

  it('should have an expanded sidebar initially', () => {
    expect(
      getState().sidebarCollapsed
    ).toBe(false);
  });

  it('should have a closed mobile sidebar initially', () => {
    expect(
      getState().mobileSidebarOpen
    ).toBe(false);
  });

  it('should collapse the desktop sidebar', () => {
    getState().toggleSidebar();

    expect(
      getState().sidebarCollapsed
    ).toBe(true);
  });

  it('should expand the sidebar after toggling twice', () => {
    getState().toggleSidebar();
    getState().toggleSidebar();

    expect(
      getState().sidebarCollapsed
    ).toBe(false);
  });

  it('should explicitly set the sidebar to collapsed', () => {
    getState().setSidebarCollapsed(true);

    expect(
      getState().sidebarCollapsed
    ).toBe(true);
  });

  it('should explicitly set the sidebar to expanded', () => {
    getState().setSidebarCollapsed(true);
    getState().setSidebarCollapsed(false);

    expect(
      getState().sidebarCollapsed
    ).toBe(false);
  });

  it('should open the mobile sidebar', () => {
    getState().toggleMobileSidebar();

    expect(
      getState().mobileSidebarOpen
    ).toBe(true);
  });

  it('should close the mobile sidebar after toggling twice', () => {
    getState().toggleMobileSidebar();
    getState().toggleMobileSidebar();

    expect(
      getState().mobileSidebarOpen
    ).toBe(false);
  });

  it('should explicitly close the mobile sidebar', () => {
    getState().toggleMobileSidebar();
    getState().closeMobileSidebar();

    expect(
      getState().mobileSidebarOpen
    ).toBe(false);
  });

  it('should manage desktop and mobile sidebar states independently', () => {
    getState().toggleSidebar();

    expect(
      getState().sidebarCollapsed
    ).toBe(true);

    expect(
      getState().mobileSidebarOpen
    ).toBe(false);

    getState().toggleMobileSidebar();

    expect(
      getState().sidebarCollapsed
    ).toBe(true);

    expect(
      getState().mobileSidebarOpen
    ).toBe(true);

    getState().closeMobileSidebar();

    expect(
      getState().sidebarCollapsed
    ).toBe(true);

    expect(
      getState().mobileSidebarOpen
    ).toBe(false);
  });

  it('should reset the UI store to its initial state', () => {
    getState().setSidebarCollapsed(true);
    getState().toggleMobileSidebar();

    getState().reset();

    expect(
      getState().sidebarCollapsed
    ).toBe(false);

    expect(
      getState().mobileSidebarOpen
    ).toBe(false);
  });

  it('should persist the desktop sidebar preference', () => {
    getState().setSidebarCollapsed(true);

    const storedValue =
      localStorage.getItem(STORAGE_KEY);

    expect(storedValue).not.toBeNull();

    const persisted = JSON.parse(
      storedValue!
    );

    expect(
      persisted.state.sidebarCollapsed
    ).toBe(true);
  });

  it('should not persist mobile sidebar state', () => {
    getState().toggleMobileSidebar();

    const storedValue =
      localStorage.getItem(STORAGE_KEY);

    expect(storedValue).not.toBeNull();

    const persisted = JSON.parse(
      storedValue!
    );

    expect(
      persisted.state
    ).not.toHaveProperty(
      'mobileSidebarOpen'
    );
  });

  it('should restore persisted sidebar preferences', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          sidebarCollapsed: true,
        },
        version: 1,
      })
    );

    await useUIStore.persist.rehydrate();

    expect(
      getState().sidebarCollapsed
    ).toBe(true);

    expect(
      getState().mobileSidebarOpen
    ).toBe(false);
  });
});
