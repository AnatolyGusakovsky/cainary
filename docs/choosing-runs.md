# Choosing the number of runs

Every run of an AI check costs time and money, so the question is how few runs are enough. The answer depends on what you want the runs to tell you.

## 1. Is the pass rate above the threshold?

The 95% Wilson interval shows how sure the measured pass rate is. For a check that passes 90% of the time:

| Runs | Typical result | 95% interval |
| ---: | -------------- | ------------ |
|   10 | 9/10           | 60%–98%      |
|   20 | 18/20          | 70%–97%      |
|   40 | 36/40          | 77%–96%      |
|  100 | 90/100         | 83%–94%      |

With 10 runs, "90%" could really be anything from 60% to 98%. That is fine for a smoke test with a low threshold, but not for a strict one. Use `strict: true` when a false pass is costly: it requires the lower end of the interval to meet the threshold.

## 2. Did the pass rate really drop?

Detecting a regression against the baseline needs more runs than checking a threshold, because both the baseline and the current run are noisy. The table shows the chance that Cainary flags a real drop (statistical power), at the default 5% significance level, when the baseline and the current run have the same number of runs:

| Real drop  | 20 runs | 40 runs | 75 runs | 100 runs | 200 runs |
| ---------- | ------: | ------: | ------: | -------: | -------: |
| 95% to 75% |     38% |     75% |     96% |      99% |     100% |
| 90% to 70% |     34% |     66% |     91% |      97% |     100% |
| 80% to 60% |     29% |     54% |     81% |      91% |     100% |
| 95% to 85% |      9% |     28% |     59% |      71% |      95% |
| 90% to 80% |     11% |     24% |     45% |      57% |      85% |

Large drops are caught with 40 to 75 runs. Drops of 10 percentage points need 150 to 200.

### Record the baseline with more runs

Baselines are recorded rarely, so give them more runs with `baselineRuns`. The everyday run stays cheap, and power goes up sharply. With a 200-run baseline:

| Real drop  | 20 runs | 40 runs | 75 runs | 100 runs |
| ---------- | ------: | ------: | ------: | -------: |
| 90% to 70% |     63% |     88% |     98% |      99% |
| 95% to 85% |     35% |     57% |     76% |      84% |
| 90% to 80% |     26% |     44% |     62% |      70% |

```ts
await reliably(check, { runs: 40, baselineRuns: 200, threshold: 0.8 });
```

## Rules of thumb

- **Smoke test** (is the feature broken?): 10 runs and a low threshold.
- **Quality gate** (is it good enough to ship?): 20 to 40 runs, with `strict: true` if a false pass is costly.
- **Regression watch** (did a model or prompt change make it worse?): 40 or more runs, and a baseline recorded with `baselineRuns: 200`.
- Use `concurrency` to run several attempts at once, and `budgetMs` to cap the total time.

## How the numbers were computed

The interval widths come from Cainary's own `wilsonInterval()`. The power figures are exact, not simulated: for every possible pair of baseline and current pass counts, weighted by their binomial probabilities, they sum the cases where the current pass rate is lower and the one-sided Fisher's exact test gives p < 0.05, the same rule Cainary applies.
