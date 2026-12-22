# Cainary

Statistically reliable tests for AI features, as a [Playwright Test](https://playwright.dev) plugin.

AI features give different answers on every run, so a single green test proves little and a single red one may be noise. Cainary runs each AI check several times, reports the pass rate with a confidence interval, and compares it with a stored baseline, so a real regression is told apart from random variation.

> **Status:** early development. Nothing is published to npm yet. See [docs/PROGRESS.md](docs/PROGRESS.md).

## What it will do

- Run a check N times inside a Playwright test and pass on a pass-rate threshold, such as "at least 8 of 10".
- Report each pass rate with a 95% Wilson confidence interval, and pass^k, the chance that k runs in a row all pass.
- Store a baseline file in your repo and flag a test as **regressed** only when the drop is statistically significant.
- Provide ready-made checks: JSON schema, required facts, banned content, change-the-input (metamorphic) checks and a vendor-neutral LLM judge.
- Produce console, JUnit XML and HTML reports for CI.

## Core API preview

The runner-independent core already works. The Playwright integration comes next.

```ts
import { evaluate, repeat } from 'cainary';

// Ask the support bot the same question 20 times, 4 at a time.
const results = await repeat(
  async ({ signal }) => {
    const answer = await askSupportBot('Can I get a refund after 60 days?', { signal });
    return answer.includes('90 days');
  },
  { runs: 20, concurrency: 4, timeoutMs: 30_000 },
);

const verdict = evaluate(results, { threshold: 0.9, baseline: { passes: 19, runs: 20 } });
console.log(verdict.reason);
// 14/20 passed (70%, 95% CI 48%–85%); below the 90% threshold; regressed from 19/20 (p = 0.046).
```

`askSupportBot` stands for your own code that calls the AI feature.

## Design

- [Architecture decisions](docs/adr/README.md)
- [Baseline file format](docs/baseline-format.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[Apache-2.0](LICENSE)
