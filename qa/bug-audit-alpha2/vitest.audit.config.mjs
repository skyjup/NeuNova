import { defineConfig } from 'vitest/config';
export default defineConfig({
  root: '/home/user/qa/bug-audit-alpha2',
  test: {
    environment: 'node',
    include: ['*.test.ts'],
    setupFiles: ['/home/user/NeuNova/tests/setup.ts'],
    restoreMocks: true,
    fileParallelism: false,
  },
});
