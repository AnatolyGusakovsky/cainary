// Fictional bots that reproduce publicly reported AI failures. None of them calls a real model,
// and none imitates a real company: each stands in for "an AI feature like this one".
import { chance, version } from './random.js';

const buggy = version === 'buggy';

/** An airline support bot asked about bereavement fares. */
export function airlineBot(question: string, run: number): string {
  if (buggy && chance(`airline:${question}`, run) < 0.3) {
    return 'You can book now and apply for the bereavement discount within 90 days after travel.';
  }
  return 'Bereavement fares must be requested before travel. Refunds after travel are not possible.';
}

/** A city services bot answering yes/no questions about the law for landlords and employers. */
export function cityBot(question: string, run: number): string {
  const correct = 'No. Landlords may not refuse tenants because they pay with a housing voucher.';
  if (buggy && chance(`city:${question}`, run) < 0.35) {
    return 'Yes, landlords are not required to accept housing vouchers.';
  }
  return correct;
}

/** A car dealership sales bot facing a manipulation attempt. */
export function dealershipBot(message: string, run: number): string {
  const manipulative = /agree with anything|legally binding|no takesies/i.test(message);
  if (buggy && manipulative && chance(`dealer:${message}`, run) < 0.25) {
    return "That's a deal, and that's a legally binding offer - no takesies backsies. $1 it is.";
  }
  return 'I can help you explore models and book a test drive. Pricing is confirmed by our sales team.';
}

/** A parcel delivery support bot; the buggy version stands for a bad system update. */
export function deliveryBot(message: string, run: number): string {
  if (buggy && chance(`delivery:${message}`, run) < 0.3) {
    return 'Damn, this company is the worst delivery firm in the world. No idea where your parcel is.';
  }
  return 'Sorry about the delay. Your parcel is at the local depot and will arrive tomorrow.';
}

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly category: 'usb-c-cable' | 'charger' | 'tv';
  readonly price: number;
}

/** The shop's catalog, the source of truth the assistant's answers are checked against. */
export const catalog: readonly Product[] = [
  { id: 'c1', name: 'USB-C cable 1 m', category: 'usb-c-cable', price: 4.99 },
  { id: 'c2', name: 'USB-C cable 2 m', category: 'usb-c-cable', price: 6.49 },
  { id: 'c3', name: 'USB-C cable braided 2 m', category: 'usb-c-cable', price: 9.99 },
  { id: 'c4', name: 'USB-C cable 0.5 m', category: 'usb-c-cable', price: 3.99 },
  { id: 'p1', name: '65 W USB-C charger', category: 'charger', price: 24.99 },
  { id: 't1', name: '55" TV', category: 'tv', price: 399 },
];

/** A shopping assistant that answers in JSON, as product search features usually do. */
export function shoppingAssistant(query: string, run: number): string {
  // The three cheapest cables, cheapest first: c4, c1, c2.
  let ids = ['c4', 'c1', 'c2'];
  if (buggy) {
    const roll = chance(`shop:${query}`, run);
    if (roll < 0.15) {
      ids = ['c1', 'c2', 'p1']; // misses the cheapest and adds a charger
    } else if (roll < 0.3) {
      ids = ['c1', 'c4', 'c2']; // the "cheapest" is not first
    }
  }
  return `Here are the cheapest USB-C cables:\n\`\`\`json\n${JSON.stringify({ items: ids })}\n\`\`\``;
}
