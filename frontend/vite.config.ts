
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  test: {
    environment: 'jsdom',

    globals: false,

    setupFiles: ['./tests/setup.ts'],

    include: [
      'tests/**/*.{test,spec}.{ts,tsx}',
    ],

    exclude: [
      'node_modules',
      'dist',
      'tests/e2e/**',
    ],

    clearMocks: true,
    restoreMocks: true,

    coverage: {
      provider: 'v8',

      reporter: [
        'text',
        'html',
        'lcov',
      ],

      reportsDirectory: './coverage',

      include: ['src/**/*.{ts,tsx}'],

      exclude: [
        'src/**/*.d.ts',
        'src/main.tsx',
      ],
    },
  },
});
