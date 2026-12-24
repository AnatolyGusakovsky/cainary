import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  reporter: [
    ['line'],
    ['junit', { outputFile: 'results/junit.xml' }],
    ['cainary/reporter', { outputFile: 'results/cainary.json' }],
  ],
  workers: 2,
});
