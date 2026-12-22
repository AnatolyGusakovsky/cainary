# 0002. Tooling and package format

- Status: Accepted
- Date: 2026-12-22

## Context

The package must be easy to install in modern Playwright projects, and the codebase must be strict enough that review can focus on behaviour, not style.

## Decision

- **Language:** TypeScript 5.9 in strict mode, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. TypeScript 7 is out, but typescript-eslint 8 supports only versions below 6.1, so we stay on 5.9 until the lint tooling catches up.
- **Module format:** ESM only, compiled with `tsc`, with type declarations and source maps. Node.js 20 or newer. Playwright's TypeScript test files load ESM packages without extra setup.
- **Tests:** Vitest, with v8 coverage gates at 90% for lines, branches, functions and statements.
- **Lint and format:** ESLint with typescript-eslint's strict type-checked rules, and Prettier.
- **CI:** GitHub Actions on Node 20, 22 and 24, running exactly `npm run check`.
- **License:** Apache-2.0, which includes an explicit patent grant.

## Consequences

- Consumers on CommonJS-only setups need a dynamic `import()`. We will revisit dual publishing if users ask for it.
- Moving to TypeScript 7 is a future record, once typescript-eslint supports it.
