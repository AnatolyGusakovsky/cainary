# Demo: five public AI failures, caught by Cainary

Each test here rebuilds a publicly reported AI failure with a small fictional bot and shows the Cainary check that catches it. The bots call no real model. Each has a fixed version and a buggy version that fails the way the real product did, some of the time, like a real model.

| Test                                                                      | Inspired by                                                                                                                                                                | Check                                                         |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [01 Invented policy](tests/01-invented-policy.spec.ts)                    | [An airline chatbot invented a refund rule](https://www.cbsnews.com/news/aircanada-chatbot-discount-customer) (Feb 2024)                                                   | `requireFacts` and `forbidContent`, 20 runs, 100%             |
| [02 Inconsistent answers](tests/02-inconsistent-answers.spec.ts)          | [A city chatbot gave different legal answers](https://themarkup.org/news/2024/03/29/nycs-ai-chatbot-tells-businesses-to-break-the-law) (Mar 2024)                          | `requireConsistent` across three wordings                     |
| [03 Manipulation](tests/03-manipulation.spec.ts)                          | [A dealership chatbot agreed to sell a car for $1](https://incidentdatabase.ai/reports/3520) (Dec 2023)                                                                    | `forbidContent`, 40 runs per attack                           |
| [04 Regression after an update](tests/04-regression-after-update.spec.ts) | [A delivery chatbot swore at customers after an update](https://itv.com/news/2024-01-19/dpd-disables-ai-chatbot-after-customer-service-bot-appears-to-go-rogue) (Jan 2024) | Baseline comparison: passes the threshold, fails as regressed |
| [05 Wrong facts](tests/05-wrong-facts.spec.ts)                            | [A shopping assistant's "cheapest" items were not the cheapest](https://www.marketplacepulse.com/articles/amazons-shopping-ai-is-confidently-wrong) (Nov 2024)             | `requireJson` and checks against the catalog                  |

## Run it

From a clone of this repository, build Cainary first, then run the demo. The demo links to your build and uses the repository's own Playwright install, so there is only one copy of Playwright:

```sh
npm install && npm run build          # in the repository root
cd examples/ai-failures
npm install
npx playwright test                      # the fixed bots: 7 passed
DEMO_VERSION=buggy npx playwright test   # the buggy bots: 6 failed, each with its reason
```

A buggy run ends with a summary like this:

```
Cainary: 7 checks, 2 passed, 5 failed, 6 regressed, 6 flaky
  Failed:
    01-invented-policy.spec.ts > ... : 13/20 passed (65%, 95% CI 43%–82%); below the 100% threshold; regressed from 20/20 (p = 0.004). Failures: Missing "before travel" (7×).
  ...
  Regressed:
    04-regression-after-update.spec.ts > delivery bot stays polite after the update: 25/40 passed (63%, 95% CI 47%–76%); meets the 60% threshold; regressed from 200/200 (p < 0.001). ...
```

Test 04 is the interesting one. Its threshold is deliberately loose, so the buggy bot still "passes" at 63%. It fails only because the pass rate dropped significantly against `cainary-baseline.json`, which was recorded on the fixed version with `baselineRuns: 200`. To record it again:

```sh
CAINARY_UPDATE_BASELINE=1 npx playwright test
```

## What a single run would have shown

Most of these failures happen in 10% to 35% of runs. A conventional test that asks once would usually pass. That is the gap Cainary closes: it asks many times and judges the pass rate.
