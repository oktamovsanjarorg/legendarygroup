import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'happy-dom',
    setupFiles: ['src/test-setup.ts'],
    // Oqim testlari parallel yuklamada 5 s dan oshishi mumkin (alohida — < 1 s).
    testTimeout: 20_000,
  },
});
