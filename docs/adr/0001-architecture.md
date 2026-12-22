# 0001. Core engine independent of the test runner

- Status: Accepted
- Date: 2026-12-22

## Context

Cainary's first integration is Playwright Test, but the hard part, deciding whether a set of repeated AI results is a pass, a flake or a regression, has nothing to do with Playwright. Teams also use Vitest, Jest and plain scripts, and the baseline file should outlive any one runner.

## Decision

The code is split into three layers with one-way dependencies:

1. **Core** (`src/core/`): pure functions and types for pass rates, confidence intervals, pass^k, regression tests, verdicts and the baseline file. No dependency on Playwright, the file system or the network. Fully deterministic.
2. **Runner adapter** (`src/playwright/`): a thin layer that runs a check N times inside a Playwright test, collects results, calls the core and reports through Playwright's `expect` and test annotations. `@playwright/test` is an optional peer dependency, imported only here.
3. **Reporters** (`src/reporters/`): turn core results into console, JUnit XML and HTML output.

The core has zero runtime dependencies.

## Consequences

- The core can be tested exhaustively without a browser, and its behaviour is identical in every runner.
- Adding a Vitest or Jest adapter later means writing only a new adapter.
- The adapter must not contain statistical logic. Reviews should reject logic that leaks into it.
