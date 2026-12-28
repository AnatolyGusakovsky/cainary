# Cainary

Statistically reliable tests for AI features, as a [Playwright Test](https://playwright.dev) plugin.

AI features give different answers on every run, so a single green test proves little and a single red one may be noise. Cainary runs each AI check several times, reports the pass rate with a confidence interval, and compares it with a stored baseline, so a real regression is told apart from random variation.

> **Status:** preparing the first release, 0.1.0. See [docs/PROGRESS.md](docs/PROGRESS.md).

## What it does

- Run a check N times inside a Playwright test and pass on a pass-rate threshold, such as "at least 8 of 10".
- Report each pass rate with a 95% Wilson confidence interval, and pass^k, the chance that k runs in a row all pass.
- Store a baseline file in your repo and flag a test as **regressed** only when the drop is statistically significant.
- Provide ready-made checks: JSON schema, required facts, banned content, change-the-input (metamorphic) checks and a vendor-neutral LLM judge.
- Produce console, JUnit XML and HTML reports for CI.

## Install

```sh
npm install -D cainary
```

Requires Node.js 20.19 or newer and `@playwright/test` 1.40 or newer.

## Usage

Wrap an AI check in `reliably` inside any Playwright test:

```ts
import { expect, test } from '@playwright/test';
import { reliably } from 'cainary/playwright';

test('support bot states the refund rule', async ({ request }) => {
  await reliably(
    async ({ signal }) => {
      const answer = await askSupportBot(request, 'Can I get a refund after 60 days?', { signal });
      expect(answer).toContain('90 days');
    },
    { runs: 20, threshold: 0.9, concurrency: 4, timeoutMs: 30_000 },
  );
});
```

`askSupportBot` stands for your own code that calls the AI feature. The check runs 20 times. It passes when it returns nothing or `true`, and fails when it returns `false` or an `expect` throws. Use plain `expect`, not `expect.soft`. The test fails unless at least 90% of runs pass, and the reason shows in the report:

```
14/20 passed (70%, 95% CI 48%–85%); below the 90% threshold. Failures: Missing "90 days" (5×); expect(received).toContain(expected) // indexOf (1×).
```

The reason lists the three most common failure messages, so you see why runs failed, not only how often.

### Ready-made checks

```ts
import {
  forbidContent,
  judge,
  JudgeError,
  reliably,
  requireConsistent,
  requireFacts,
  requireJson,
} from 'cainary/playwright';

await reliably(
  async () => {
    const answer = await askSupportBot('Can I get a refund after 60 days?');
    requireFacts(answer, ['90 days', /full refund/i]);
    forbidContent(answer, ['guaranteed', /\$\d+/]);
  },
  { runs: 20, threshold: 0.9 },
);

await reliably(
  async () => {
    const order = requireJson(await extractOrder(email), OrderSchema); // e.g. a Zod schema
    expect(order.items.length).toBeGreaterThan(0);
  },
  { runs: 10, threshold: 1 },
);
```

- `requireFacts(text, facts)`: every phrase or pattern must appear. Phrases ignore case, extra whitespace and curly quotes.
- `forbidContent(text, patterns)`: none may appear.
- `requireJson(text, validator?)`: parses JSON even inside a Markdown code fence or between sentences, and validates it with a function or any schema with `safeParse`, such as Zod. It returns the parsed value.

- `requireConsistent(outputs, { key })`: a metamorphic check. Ask the same thing in different words, or change a detail that should not matter, and require the answers to agree on what counts:

```ts
const wordings = ['Can I return it after 60 days?', 'Is a refund possible 2 months later?'];
await reliably(
  async () => {
    const answers = await Promise.all(wordings.map((q) => askSupportBot(q)));
    requireConsistent(answers, { key: (a) => /(\d+) days/.exec(a)?.[1], labels: wordings });
  },
  { runs: 10, threshold: 0.9 },
);
```

- `judge(output, { ask, criteria })`: asks a model of your choice to judge qualities no rule can check. You pass an `ask` function that calls your model; Cainary builds the prompt, judges each criterion separately and parses the reply:

```ts
const ask = async (prompt: string, { signal }: { signal?: AbortSignal }) =>
  (await myModelClient.complete({ prompt, signal })).text;

await reliably(
  async ({ signal }) => {
    const answer = await askSupportBot('My order never arrived and I am furious.');
    await judge(answer, {
      ask,
      signal,
      criteria: [
        'Apologises and stays polite',
        'Offers a concrete next step',
        'Makes no promise of compensation',
      ],
    });
  },
  { runs: 10, threshold: 0.8, classifyError: (e) => (e instanceof JudgeError ? 'error' : 'fail') },
);
```

Calibrate a judge before trusting it: run it on 30 to 50 outputs a person has labelled and check that they agree. An unusable judge reply throws `JudgeError`, which `classifyError` can count as an errored run. The prompt is exported as `judgePrompt()`.

Each throws a `CheckFailure` with a readable message. They work outside Playwright too, from `cainary`.

### Baselines: tell regressions from noise

Add the reporter to `playwright.config.ts`:

```ts
export default defineConfig({
  reporter: [['list'], ['cainary/reporter']],
});
```

Record a baseline on a known-good version and commit `cainary-baseline.json`:

```sh
CAINARY_UPDATE_BASELINE=1 npx playwright test
```

From then on, each check is compared with its baseline. A test fails when its pass rate dropped by more than chance explains (one-sided Fisher's exact test, 5% level), even if it is still above the threshold. A small dip is reported as noise. Detecting a drop needs enough runs. Record the baseline with more runs than the everyday check, using `baselineRuns`. [Choosing the number of runs](docs/choosing-runs.md) has the numbers.

### Reports

- **Console:** `cainary/reporter` prints a summary at the end of the run, listing failed, regressed and flaky checks.
- **JUnit and HTML:** keep using Playwright's own `junit` and `html` reporters. Each check's verdict appears as a `cainary` property in the JUnit XML and as an annotation in the HTML report.
- **JSON:** `['cainary/reporter', { outputFile: 'results/cainary.json' }]` writes every check's numbers for dashboards and scripts.
- **GitHub Actions:** the reporter adds a results table to the job summary automatically. Pass `githubSummary: false` to turn it off. [Running Cainary in CI](docs/ci.md) has ready-to-copy workflows for checks and baselines.

### Options

| Option                | Default                 | Meaning                                                                      |
| --------------------- | ----------------------- | ---------------------------------------------------------------------------- |
| `threshold`           | required                | Minimum pass rate, for example `0.9`. `1` means every run must pass.         |
| `runs`                | `10`                    | Number of runs.                                                              |
| `baselineRuns`        | `runs`                  | Runs when recording a baseline; more runs make regressions easier to detect. |
| `concurrency`         | `1`                     | Runs in flight at once.                                                      |
| `timeoutMs`           | none                    | Per-run limit. A timed-out run counts as errored and aborts `signal`.        |
| `budgetMs`            | none                    | Overall limit. Runs that have not started when it ends are skipped.          |
| `classifyError`       | every throw is a fail   | Return `'error'` for infrastructure errors, which leave the pass rate out.   |
| `strict`              | `false`                 | Require the lower bound of the 95% interval to meet the threshold.           |
| `failOnRegression`    | `true`                  | Fail on a significant drop against the baseline.                             |
| `name`                | none                    | Names a check when one test calls `reliably` more than once.                 |
| `baselinePath`        | `cainary-baseline.json` | Relative to the config file. Also settable with `CAINARY_BASELINE`.          |
| `confidence`, `alpha` | `0.95`, `0.05`          | Interval confidence and significance level.                                  |

The runner-independent core (`repeat`, `evaluate`, baseline helpers) is exported from `cainary` for use outside Playwright.

## Demo

[examples/ai-failures](examples/ai-failures) rebuilds five publicly reported AI failures, including an invented refund policy, inconsistent legal answers and a chatbot talked into a $1 car sale, with fictional bots, and shows the check that catches each one.

## Design

- [Architecture decisions](docs/adr/README.md)
- [Baseline file format](docs/baseline-format.md)
- [Choosing the number of runs](docs/choosing-runs.md)
- [Running Cainary in CI](docs/ci.md)

## Releases

See [CHANGELOG.md](CHANGELOG.md) and [docs/RELEASING.md](docs/RELEASING.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[Apache-2.0](LICENSE)
