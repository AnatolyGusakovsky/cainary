# Progress

The working log for Cainary's build. The plan, phases and definitions of done live in the [project plan](https://claude.ai/artifact/Mq16F4bxsZWbmZZtiZD5Cp). This file records where the work stands, so each daily session can continue where the last one stopped.

## Current phase

**Phase 0: Foundations.** Pull request open, waiting for review.

## Phase 0: Foundations

- [x] Repo skeleton: package.json, TypeScript strict config, ESM build
- [x] Tests with Vitest and 90% coverage gates
- [x] ESLint (strict, type-checked) and Prettier
- [x] CI on Node 20, 22 and 24 running `npm run check`
- [x] License, README, contributing guide, code of conduct, security policy, changelog
- [x] Issue and pull request templates, Dependabot
- [x] Decision records: 0001 architecture, 0002 tooling, 0003 statistical methods (proposed)
- [x] Baseline file format specification (version 1)
- [ ] Anatoly approves the architecture record (done when the Phase 0 pull request is merged)

## Phase 1: Core engine

- [ ] Pass rate and Wilson interval
- [ ] pass^k estimator
- [ ] Fisher's exact test for regressions
- [ ] Verdicts (pass, fail, flaky, regressed, noise) with plain-language reasons
- [ ] Baseline read, write and compare
- [ ] Repeat runner with time and parallelism limits

## Log

| Date       | Work                                          | Pull request        |
| ---------- | --------------------------------------------- | ------------------- |
| 2026-12-22 | Initial commit on `main`, Phase 0 foundations | Phase 0 foundations |
