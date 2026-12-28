# Progress

The working log for Cainary's build. The plan, phases and definitions of done live in the [project plan](https://claude.ai/artifact/Mq16F4bxsZWbmZZtiZD5Cp). This file records where the work stands, so each daily session can continue where the last one stopped.

## Current phase

**Phase 5: Launch.** Phases 0, 1, 3 and 4 are done. Phase 2 (promptfoo) was dropped. The release workflow and the launch article draft are ready. Next: Anatoly publishes 0.1.0 to npm and the article.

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
- [x] JUnit XML and HTML: verdicts carried by Playwright's own reporters (ADR 0005)
- [x] JSON report and GitHub Actions job summary

## Phase 4: Checks, demos and docs

- [x] Check helpers: JSON (with any `safeParse` schema), required facts, banned content
- [x] Most common failure reasons in every verdict
- [x] Metamorphic checks (same meaning, different wording): `requireConsistent()`
- [x] Vendor-neutral LLM judge helper (ADR 0006)
- [x] Demo suites based on public AI failures (`examples/ai-failures`)
- [x] Guide: choosing the number of runs, plus the `baselineRuns` option

## Phase 5: Launch

- [x] Version 0.1.0, release workflow with trusted publishing, `docs/RELEASING.md`
- [x] Draft launch article for Anatoly to review (26 Dec)
- [ ] First publish to npm (Anatoly, by hand, see `docs/RELEASING.md`)
- [x] Outreach plan: communities, curated lists, conference calls for talks, talk abstract draft (27 Dec)
- [x] CI guide, `docs/ci.md` (28 Dec)
- [ ] Announcement posts and talk submissions (Anatoly)

## Log

| Date       | Work                                          | Pull request                                                |
| ---------- | --------------------------------------------- | ----------------------------------------------------------- |
| 2026-12-22 | Initial commit on `main`, Phase 0 foundations | [#1](https://github.com/AnatolyGusakovsky/cainary/pull/1)   |
| 2026-12-22 | Statistics core and verdicts                  | [#2](https://github.com/AnatolyGusakovsky/cainary/pull/2)   |
| 2026-12-22 | Repeat runner and baseline file support       | [#3](https://github.com/AnatolyGusakovsky/cainary/pull/3)   |
| 2026-12-23 | Dependabot: keep `@types/node` major pinned   | [#5](https://github.com/AnatolyGusakovsky/cainary/pull/5)   |
| 2026-12-23 | Playwright integration and reporter           | [#6](https://github.com/AnatolyGusakovsky/cainary/pull/6)   |
| 2026-12-24 | JSON report and GitHub job summary            | [#7](https://github.com/AnatolyGusakovsky/cainary/pull/7)   |
| 2026-12-24 | Check helpers                                 | [#8](https://github.com/AnatolyGusakovsky/cainary/pull/8)   |
| 2026-12-24 | Failure reasons in verdicts                   | [#9](https://github.com/AnatolyGusakovsky/cainary/pull/9)   |
| 2026-12-25 | Metamorphic consistency check                 | [#10](https://github.com/AnatolyGusakovsky/cainary/pull/10) |
| 2026-12-25 | LLM judge                                     | [#11](https://github.com/AnatolyGusakovsky/cainary/pull/11) |
| 2026-12-25 | Runs guide and `baselineRuns`                 | [#12](https://github.com/AnatolyGusakovsky/cainary/pull/12) |
| 2026-12-26 | Demo suite of public AI failures              | [#13](https://github.com/AnatolyGusakovsky/cainary/pull/13) |
| 2026-12-26 | Release preparation for 0.1.0                 | [#14](https://github.com/AnatolyGusakovsky/cainary/pull/14) |
| 2026-12-27 | Demo runs in place as its README says         | [#16](https://github.com/AnatolyGusakovsky/cainary/pull/16) |
| 2026-12-28 | CI guide with GitHub Actions workflows        | [#18](https://github.com/AnatolyGusakovsky/cainary/pull/18) |
