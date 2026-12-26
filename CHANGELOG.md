# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Project foundations: TypeScript build, tests with coverage gates, linting, formatting, CI on Node 20, 22 and 24, contribution guide, code of conduct, security policy and the first architecture decision records.
- Statistics core: pass rate, Wilson score interval, pass^k, one-sided Fisher's exact test, and `evaluate()`, which turns repeated results into a verdict with a plain-language reason.
- `repeat()`: runs a check N times with a concurrency limit, a per-run timeout (with an `AbortSignal`), an overall time budget and a hook for counting infrastructure errors separately.
- Baseline file support: `parseBaseline()`, `serializeBaseline()`, `createBaseline()` and `updateBaseline()`, following the version 1 format.
- Playwright integration: `reliably()` from `cainary/playwright` runs an AI check N times inside a test, fails on the threshold or on a significant regression, and annotates the test with the reason.
- `cainary/reporter`: prints a summary of all checks and records the baseline when `CAINARY_UPDATE_BASELINE=1` is set.
- End-to-end tests that run the real Playwright runner against the packed package, in both an ES module and a CommonJS project.
- Reporter `outputFile` option: a versioned JSON report of every check.
- Reporter GitHub Actions job summary: a Markdown table of results, failed and regressed checks first.
- Check helpers: `requireFacts()`, `forbidContent()` and `requireJson()`, exported from `cainary` and `cainary/playwright`.
- Failure reasons: each verdict lists the three most common failure messages with counts, in the test error, the annotation, the console summary and the JSON report (`failures`). `summarizeFailures()` is exported from `cainary`.
- `requireConsistent()`: a metamorphic check that outputs for equivalent inputs agree on a chosen key.
- `judge()`: a vendor-neutral LLM judge that takes your own `ask` function, judges each criterion separately and throws `JudgeError` on unusable replies. `judgePrompt()` exposes the prompt.
- `baselineRuns` option: record baselines with more runs than everyday checks, for much higher power to detect regressions.
- Guide: [choosing the number of runs](docs/choosing-runs.md), with exact power tables.
- Demo suite `examples/ai-failures`: five publicly reported AI failures rebuilt with fictional bots, run in CI against the packed package.
- `requireJson()` narrows its return type when given a TypeScript type guard.
- p-values below 0.001 are shown as `p < 0.001`. `formatPValue()` is exported.
- Release workflow: publishing a GitHub release publishes to npm with trusted publishing and provenance. See `docs/RELEASING.md`.

### Changed

- Requires Node.js 20.19 or newer, the first Node 20 release that can `require()` ES modules, which CommonJS Playwright projects need.
- The package includes `src`, so source maps and "go to definition" open the TypeScript source.
