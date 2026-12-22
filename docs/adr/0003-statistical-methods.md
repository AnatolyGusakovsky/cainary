# 0003. Statistical methods

- Status: Proposed (implemented in `src/core/`; accepted when that pull request is merged)
- Date: 2026-12-22

## Context

Typical AI test suites repeat each check only 5 to 20 times, because every run costs money and time. The methods must therefore stay valid at small sample sizes, be explainable in one sentence in a test report, and need no runtime dependencies.

## Decision

1. **Pass rate interval: Wilson score interval, 95% by default.** The simple "Wald" interval is badly wrong at small n and at pass rates near 0 or 1, which is exactly where AI tests live. Wilson keeps close to the nominal coverage there (Brown, Cai and DasGupta, "Interval Estimation for a Binomial Proportion", _Statistical Science_ 16(2), 2001).
2. **Consistency: pass^k.** This is the probability that k independent runs all pass, estimated without bias from n runs with c passes as C(c, k) / C(n, k) (Yao et al., "τ-bench", arXiv:2406.12045, 2024). It answers "how often will a user who tries k times never see a failure?".
3. **Regression check: one-sided Fisher's exact test** comparing the baseline's passes and runs with the current ones, at a significance level of 0.05 by default. It is exact, so it stays valid when counts are tiny, where the two-proportion z-test is not.
4. **Verdicts per test:**
   - _pass_: the pass rate meets the threshold. In `strict` mode the Wilson lower bound must meet it instead.
   - _fail_: the pass rate is below the threshold.
   - _flaky_ is a label added to pass or fail when some runs passed and some failed.
   - _regressed_: a baseline exists, and Fisher's test finds the drop significant.
   - _noise_: the pass rate dropped against the baseline, but not significantly.
     Runs that errored (for example a timeout or an API error) are counted separately and excluded from the pass rate, so infrastructure problems are not reported as quality changes.

## Consequences

- With many tests, some will look regressed by chance (at 0.05, about 1 in 20 unchanged tests). The reporter will show this caveat. A suite-level correction, such as Holm–Bonferroni, is a candidate for a later record.
- Each method is checked in unit tests against published or independently computed reference values: Newcombe (1998) for the Wilson interval, Fisher's tea-tasting example and exact binomial sums for Fisher's test, and Abramowitz and Stegun for the normal quantiles.
- The normal quantile used by the Wilson interval comes from Acklam's rational approximation (relative error below 1.15e-9), so the core needs no statistics library.
- A threshold of exactly 1 is allowed and means "every scored run must pass".
