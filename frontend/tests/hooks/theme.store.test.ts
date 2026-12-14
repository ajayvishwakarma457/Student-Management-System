
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from 'vitest';

import { useThemeStore } from
  '../../src/stores/theme.store';

const STORAGE_KEY = 'sms-theme-storage';

const getState = () => useThemeStore.getState();

const getPersistedState = () => {
  const storedValue =
    localStorage.getItem(STORAGE_KEY);

  expect(storedValue).not.toBeNull();

  return JSON.parse(storedValue!);
};

describe('Theme store', () => {
  beforeEach(() => {
    getState().reset();
    localStorage.removeItem(STORAGE_KEY);
  });

  afterEach(() => {
    getState().reset();
    localStorage.removeItem(STORAGE_KEY);
  });

  it('should have system theme initially', () => {
    expect(getState().theme).toBe('system');
  });

  it('should support light theme', () => {
    getState().setTheme('light');

    expect(getState().theme).toBe('light');
  });

  it('should support dark theme', () => {
    getState().setTheme('dark');

    expect(getState().theme).toBe('dark');
  });

  it('should support system theme', () => {
    getState().setTheme('dark');
    getState().setTheme('system');

    expect(getState().theme).toBe('system');
  });

  it('should support switching between themes', () => {
    getState().setTheme('light');

    expect(getState().theme).toBe('light');

    getState().setTheme('dark');

    expect(getState().theme).toBe('dark');

    getState().setTheme('system');

    expect(getState().theme).toBe('system');
  });

  it('should handle repeated theme selection', () => {
    getState().setTheme('dark');
    getState().setTheme('dark');

    expect(getState().theme).toBe('dark');
  });

  it('should reset theme to its default value', () => {
    getState().setTheme('dark');

    getState().reset();

    expect(getState().theme).toBe('system');
  });

  it('should persist light theme preference', () => {
    getState().setTheme('light');

    const persisted = getPersistedState();

    expect(
      persisted.state.theme
    ).toBe('light');
  });

  it('should persist dark theme preference', () => {
    getState().setTheme('dark');

    const persisted = getPersistedState();

    expect(
      persisted.state.theme
    ).toBe('dark');
  });

  it('should persist system theme preference', () => {
    getState().setTheme('dark');
    getState().setTheme('system');

    const persisted = getPersistedState();

    expect(
      persisted.state.theme
    ).toBe('system');
  });

  it('should restore a persisted theme', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          theme: 'dark',
        },
        version: 1,
      })
    );

    await useThemeStore.persist.rehydrate();

    expect(getState().theme).toBe('dark');
  });

  it('should persist the default theme after reset', () => {
    getState().setTheme('dark');

    getState().reset();

    const persisted = getPersistedState();

    expect(getState().theme).toBe('system');

    expect(
      persisted.state.theme
    ).toBe('system');
  });
});
