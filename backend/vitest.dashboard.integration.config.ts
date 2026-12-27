import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',

    include: [
      'tests/integration/dashboard/**/*.test.ts',
    ],

    testTimeout: 20000,
    hookTimeout: 180000,

    fileParallelism: false,

    clearMocks: true,
  },
});