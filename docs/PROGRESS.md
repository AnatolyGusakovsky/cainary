# Progress

The working log for Cainary's build. The plan, phases and definitions of done live in the [project plan](https://claude.ai/artifact/Mq16F4bxsZWbmZZtiZD5Cp). This file records where the work stands, so each daily session can continue where the last one stopped.

## Current phase

**Phase 3: Playwright plugin and reports.** Phases 0 and 1 are merged. Phase 2 (promptfoo) was dropped. The Playwright integration and console summary are done; JUnit and HTML output are next.

## Phase 0: Foundations

- [x] Repo skeleton: package.json, TypeScript strict config, ESM build
- [x] Tests with Vitest and 90% coverage gates
- [x] ESLint (strict, type-checked) and Prettier
- [x] CI on Node 20, 22 and 24 running `npm run check`
- [x] License, README, contributing guide, code of conduct, security policy, changelog
- [x] Issue and pull request templates, Dependabot
- [x] Decision records: 0001 architecture, 0002 tooling, 0003 statistical methods
- [x] Baseline file format specification (version 1)
- [x] Architecture approved (merged on 22 Dec)

## Phase 1: Core engine

- [x] Pass rate and Wilson interval
- [x] pass^k estimator
- [x] Fisher's exact test for regressions
- [x] Verdicts (pass, fail, flaky, regressed, noise) with plain-language reasons
- [x] Baseline read, write and compare (file reading and writing happens in the adapter, per ADR 0001)
- [x] Repeat runner with time and parallelism limits

## Phase 3: Playwright plugin and reports

- [x] Decision record 0004: Playwright API
- [x] `reliably()` in `cainary/playwright`, with annotations and a result attachment
- [x] Baseline file reading in workers, atomic writes, `CAINARY_UPDATE_BASELINE` mode
- [x] `cainary/reporter` with a console summary and baseline recording
- [x] End-to-end tests with the real Playwright runner (ES module and CommonJS projects)
- [ ] JUnit XML output with per-check pass rates
- [ ] HTML report section

## Log

| Date       | Work                                          | Pull request                                              |
| ---------- | --------------------------------------------- | --------------------------------------------------------- |
| 2026-12-22 | Initial commit on `main`, Phase 0 foundations | [#1](https://github.com/AnatolyGusakovsky/cainary/pull/1) |
| 2026-12-22 | Statistics core and verdicts                  | [#2](https://github.com/AnatolyGusakovsky/cainary/pull/2) |
| 2026-12-22 | Repeat runner and baseline file support       | [#3](https://github.com/AnatolyGusakovsky/cainary/pull/3) |
| 2026-12-23 | Dependabot: keep `@types/node` major pinned   | [#5](https://github.com/AnatolyGusakovsky/cainary/pull/5) |
| 2026-12-23 | Playwright integration and reporter           | Playwright integration                                    |
