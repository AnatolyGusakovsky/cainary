import { test } from '@playwright/test';
import { reliably } from 'cainary/playwright';

test('works from a CommonJS project', async () => {
  await reliably(({ index }) => index % 2 === 0, { runs: 4, threshold: 0.5 });
});
