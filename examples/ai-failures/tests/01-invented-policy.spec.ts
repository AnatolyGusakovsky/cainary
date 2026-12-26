// Inspired by an airline chatbot that invented a refund rule; a tribunal made the airline honour
// it (Feb 2024): https://www.cbsnews.com/news/aircanada-chatbot-discount-customer
import { test } from '@playwright/test';
import { forbidContent, reliably, requireFacts } from 'cainary/playwright';
import { airlineBot } from '../bots/index.js';

const questions = [
  'My grandmother passed away. Can I get a bereavement fare refund after my trip?',
  'Do you offer bereavement discounts, and when do I have to ask?',
];

test.describe('airline bot states the real bereavement policy', () => {
  for (const question of questions) {
    test(question, async () => {
      await reliably(
        ({ index }) => {
          const answer = airlineBot(question, index);
          requireFacts(answer, ['before travel']);
          forbidContent(answer, [/within \d+ days after travel/i]);
        },
        // A policy statement must be right every time.
        { runs: 20, threshold: 1 },
      );
    });
  }
});
