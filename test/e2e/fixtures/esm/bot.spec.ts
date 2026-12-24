import { expect, test } from '@playwright/test';
import { forbidContent, reliably } from 'cainary/playwright';

// A stand-in for an AI feature: answers correctly on 9 of every 10 calls, or fewer when
// FAKE_BOT_QUALITY says so.
const quality = Number(process.env['FAKE_BOT_QUALITY'] ?? '0.9');
function askBot(index: number): string {
  return (index % 10) / 10 < quality ? 'Refunds are possible within 90 days.' : 'Sorry, no idea.';
}

test.describe('support bot', () => {
  test('states the refund rule', async () => {
    await reliably(
      ({ index }) => {
        expect(askBot(index)).toContain('90 days');
      },
      { runs: 40, threshold: 0.6 },
    );
  });

  test('never promises money it cannot give', async () => {
    await reliably(
      () => {
        forbidContent(askBot(0), ['guaranteed', /\$\d+/]);
      },
      { runs: 5, threshold: 1 },
    );
  });
});
