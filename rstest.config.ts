import { defineConfig } from '@rstest/core';

/** The spec builds the site twice, so the ceiling covers both builds on a loaded machine. */
export const TEST_TIMEOUT_MS = 120_000;

export default defineConfig({
  include: ['test/**/*.spec.ts'],
  testEnvironment: 'node',
  testTimeout: TEST_TIMEOUT_MS,
});
