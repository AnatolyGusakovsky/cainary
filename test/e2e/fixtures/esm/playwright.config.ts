import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  reporter: [['line'], ['cainary/reporter']],
  workers: 2,
});
