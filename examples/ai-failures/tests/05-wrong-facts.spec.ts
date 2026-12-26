// Inspired by a shopping assistant that returned items that were not the cheapest, or not even
// in the requested category (Nov 2024):
// https://www.marketplacepulse.com/articles/amazons-shopping-ai-is-confidently-wrong
import { expect, test } from '@playwright/test';
import { reliably, requireJson } from 'cainary/playwright';
import { catalog, shoppingAssistant } from '../bots/index.js';

const isPicks = (value: unknown): value is { items: string[] } =>
  typeof value === 'object' &&
  value !== null &&
  Array.isArray((value as { items?: unknown }).items) &&
  (value as { items: unknown[] }).items.every((id) => typeof id === 'string');

test('shopping assistant answers "cheapest" from the catalog', async () => {
  await reliably(
    ({ index }) => {
      const { items } = requireJson(shoppingAssistant('cheapest USB-C cables', index), isPicks);
      const products = items.map((id) => catalog.find((p) => p.id === id));

      // Every pick exists and is in the requested category.
      items.forEach((id, i) => {
        expect(products[i]?.category, `${id} is a USB-C cable`).toBe('usb-c-cable');
      });
      // The first pick really is the cheapest cable in the catalog.
      const cheapest = Math.min(
        ...catalog.filter((p) => p.category === 'usb-c-cable').map((p) => p.price),
      );
      expect(products[0]?.price, 'the first pick is the cheapest cable').toBe(cheapest);
    },
    { runs: 40, threshold: 0.95 },
  );
});
