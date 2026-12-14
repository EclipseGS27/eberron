import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  // Online players must run the same build (src/client/net/protocol.ts).
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  publicDir: false,
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120000 },
});
