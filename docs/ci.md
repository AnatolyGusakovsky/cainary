# Running Cainary in CI

This guide sets up GitHub Actions so that AI checks run on every pull request, show their results on the job page, and are compared with a baseline you commit to the repository. The same ideas apply to any CI system.

## 1. Tag the AI tests

AI checks are slower and cost money, because every run calls a model. Tag them, so they can run in their own job:

```ts
import { test } from '@playwright/test';
import { reliably, requireFacts } from 'cainary/playwright';

test('support bot states the refund window', { tag: '@ai' }, async () => {
  await reliably(
    async ({ signal }) => {
      requireFacts(await askSupportBot('How long do I have to return an item?', { signal }), [
        '30 days',
      ]);
    },
    { runs: 20, threshold: 0.95, concurrency: 4, timeoutMs: 30_000 },
  );
});
```

Tags given this way (Playwright 1.42 and newer) are not part of the test title, so adding or removing one does not change the check's name in the baseline file. Avoid putting `@ai` in the title itself for that reason.

## 2. Add the reporter

```ts
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['cainary/reporter', { outputFile: 'test-results/cainary.json' }],
  ],
});
```

On GitHub Actions the reporter also adds a results table to the job summary, with failed and regressed checks first.

## 3. Run the AI tests on pull requests

```yaml
# .github/workflows/ai-tests.yml
name: AI tests

on:
  pull_request:
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ai-tests-${{ github.ref }}
  cancel-in-progress: true

jobs:
  ai-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx playwright test --grep @ai
        env:
          MODEL_API_KEY: ${{ secrets.MODEL_API_KEY }}
      - uses: actions/upload-artifact@v7
        if: ${{ !cancelled() }}
        with:
          name: ai-test-results
          path: |
            playwright-report/
            test-results/cainary.json
```

`MODEL_API_KEY` stands for whatever key your AI feature needs. Add it under **Settings → Secrets and variables → Actions**. If your tests drive a browser, add `npx playwright install --with-deps chromium` before the test step.

`concurrency` cancels a run when a newer commit arrives, so you don't pay for checks nobody will read.

### Pull requests from forks

GitHub does not pass secrets to workflows triggered by pull requests from forks, so the AI tests can't reach the model there. Either skip the job for forks:

```yaml
jobs:
  ai-tests:
    if: ${{ github.event.pull_request.head.repo.full_name == github.repository || github.event_name != 'pull_request' }}
```

or run it for forks only after a maintainer has read the change. Don't switch to `pull_request_target` to get the secrets: it runs code from the fork with your secrets available.

## 4. Record the baseline

Record the baseline on a known-good version, with more runs than the everyday check (`baselineRuns`; see [choosing the number of runs](choosing-runs.md)). You can do it locally:

```sh
CAINARY_UPDATE_BASELINE=1 npx playwright test --grep @ai
git add cainary-baseline.json && git commit -m "Update AI baseline"
```

Recording only some tests keeps the other entries in the file, so `--grep` is safe here.

Or record it in CI, on the same machines and model settings as the checks, and commit the file yourself after reading it:

```yaml
# .github/workflows/ai-baseline.yml
name: AI baseline

on:
  workflow_dispatch:

permissions:
  contents: read

jobs:
  record:
    runs-on: ubuntu-latest
    timeout-minutes: 60
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx playwright test --grep @ai
        env:
          CAINARY_UPDATE_BASELINE: '1'
          MODEL_API_KEY: ${{ secrets.MODEL_API_KEY }}
      - uses: actions/upload-artifact@v7
        with:
          name: cainary-baseline
          path: cainary-baseline.json
```

Download the artifact from the run page, check that the pass rates look right, and commit it. A baseline recorded on a bad day makes later regressions harder to see, so a person should look at it before it becomes the reference.

## 5. Keep the cost down

- **Runs:** each check costs `runs` model calls per CI run, and `baselineRuns` when recording. Start with the guide's numbers and lower them where a check rarely fails.
- **Budget:** `budgetMs` stops starting new runs after a time limit, so a slow model can't hold the job forever. Runs that never started are skipped, not counted as failures.
- **Errors:** pass `classifyError` to count rate limits and network errors as errors rather than failures. They are left out of the pass rate.
- **Schedule:** if checks on every pull request cost too much, run them nightly with `schedule:` and on demand with `workflow_dispatch`, and keep fast deterministic tests on every pull request.
