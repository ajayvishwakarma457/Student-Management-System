import { vi, beforeEach, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { resetTestData } from './reset-test-data';
import { useAuthStore, useUIStore, useThemeStore } from '../../src/stores';

vi.mock('../../src/config/env', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/config/env')>();
  return { ...original, env: { ...original.env, ENABLE_MOCK_AUTH: true, ENABLE_DEBUG: false, API_BASE_URL: 'https://api.example.test/api/v1' } };
});
vi.mock('../../src/lib/query-client', async () => {
  const { createTestQueryClient } = await import('./create-test-query-client');
  return { queryClient: createTestQueryClient() };
});

beforeEach(async () => {
  vi.stubEnv('DEV', true);
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(() => true),
  })));
  await useAuthStore.getState().reset();
  useUIStore.getState().reset();
  useThemeStore.getState().reset();
  resetTestData();
});
afterEach(async () => {
  cleanup();
  try {
    await useAuthStore.getState().reset();
    useUIStore.getState().reset();
    useThemeStore.getState().reset();
    resetTestData();
  } finally {
    localStorage.removeItem('sms-ui-storage');
    localStorage.removeItem('sms-theme-storage');
    document.documentElement.classList.remove('dark');
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
