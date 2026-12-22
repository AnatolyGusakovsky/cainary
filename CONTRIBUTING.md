# Contributing to Cainary

Thanks for helping. Cainary is small and strict on purpose: every change is tested, documented and reviewed.

## Setup

You need Node.js 20 or newer.

```sh
git clone https://github.com/AnatolyGusakovsky/cainary.git
cd cainary
npm ci
npm run check
```

`npm run check` runs everything CI runs: lint, format check, type check, tests with coverage, and the build.

## Making a change

1. Open an issue first for anything bigger than a small fix, so we can agree on the approach.
2. Create a branch from `main`.
3. Write tests first or alongside the code. Coverage must stay at or above 90% for lines, branches, functions and statements.
4. Keep unit tests deterministic. They must never call a real AI model or the network. Use recorded or fake responses.
5. Statistical code must be checked against published reference values, with the source named in the test.
6. Document every public function with TSDoc.
7. Add a line under "Unreleased" in `CHANGELOG.md` for any user-visible change.
8. For a non-obvious design choice, add a short decision record in `docs/adr/` (copy the format of an existing one).
9. Open a pull request and fill in the template. CI must be green before review.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `ci:`.

## Releases

Versions follow [Semantic Versioning](https://semver.org). Only the maintainer publishes to npm.

## Code of conduct

Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).
