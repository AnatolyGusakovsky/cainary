# 0004. Playwright API: `reliably()` and `cainary/reporter`

- Status: Accepted
- Date: 2026-12-23

## Context

Phase 3 connects the core engine to Playwright Test. The API must feel native to Playwright users, need little setup, and work with parallel workers, retries and several projects.

## Decision

1. **A plain function, not a custom `test`.** `reliably(check, options)` from `cainary/playwright` works inside any existing test and gets the test's context from `test.info()`. Teams keep their own `test` object and fixtures. The check runs N times (10 by default); `expect(...)` inside it counts as a failed run.
2. **Fail with one clear error.** Below the threshold, or after a significant regression against the baseline (unless `failOnRegression: false`), `reliably` throws a `ReliabilityError` whose message is the verdict's plain-language reason. The reason is also added as a test annotation, so it shows in Playwright's HTML report.
3. **Results travel as an attachment.** Each call attaches a small JSON payload named `cainary` (format version 1). This is Playwright's supported way to pass data from workers to reporters.
4. **Baselines are read in workers and written only by the reporter.** Workers read the baseline file once per process. With `CAINARY_UPDATE_BASELINE=1`, they skip the comparison and the reporter, `cainary/reporter`, writes the new results at the end of the run, in the main process. This avoids several workers writing one file at once. Writes are atomic (a temporary file, then a rename).
5. **Check IDs.** The baseline key is the test's title path joined with `>`, prefixed with `[project]` when the Playwright project has a name. A second call in the same test gets `> #2`, or `> name` when the `name` option is set. A retried test reuses its IDs, and the reporter keeps the last attempt.
6. **Paths.** The baseline file is resolved relative to the Playwright config file: the `baselinePath` option, else the `CAINARY_BASELINE` variable, else `cainary-baseline.json`.
7. **Package format.** The `exports` entries use the `default` condition, not `import`, because Playwright resolves reporters with CommonJS rules. Node 20.19 and later can `require()` an ES module, so CommonJS projects work too. The end-to-end tests cover both an ES module and a CommonJS project, installed from the packed tarball.

## Consequences

- Recording a baseline needs `cainary/reporter` in the config. Without it, update mode records nothing; the README says so.
- `expect.soft` inside a check would mark the whole test failed on the first soft failure, so the docs tell users to use plain `expect` or return `false`.
- Run counts matter: in the end-to-end test, 20 runs cannot tell a drop from 90% to 70% apart from chance (p ≈ 0.12), while 40 runs can (p ≈ 0.02). A guide on choosing the number of runs is planned for Phase 4.
