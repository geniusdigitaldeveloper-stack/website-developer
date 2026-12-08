import { defineConfig } from 'vitest/config';

// Ujian rules Firestore (emulator) — npm run test:rules
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/rules/**/*.spec.js'],
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false
  }
});
