import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  publicDir: false,
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120000 },
});
