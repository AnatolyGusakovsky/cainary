# Baseline file format (version 1)

A baseline records how each AI test performed on a known-good run, so later runs can be compared with it. It is a JSON file committed to the repository, by default at `cainary-baseline.json`. The format is independent of Playwright, so any language can read or write it.

## Example

```json
{
  "format": "cainary-baseline",
  "version": 1,
  "createdAt": "2026-12-22T09:00:00.000Z",
  "tests": {
    "support bot > refund policy > states the 90-day rule": {
      "runs": 10,
      "passes": 9,
      "errors": 0,
      "updatedAt": "2026-12-22T09:00:00.000Z"
    }
  }
}
```

## Fields

| Field                 | Type                 | Meaning                                            |
| --------------------- | -------------------- | -------------------------------------------------- |
| `format`              | string               | Always `"cainary-baseline"`.                       |
| `version`             | integer              | Format version. This document describes version 1. |
| `createdAt`           | string               | ISO 8601 time when the file was first written.     |
| `tests`               | object               | One entry per test, keyed by its stable test ID.   |
| `tests[id].runs`      | integer ≥ 1          | Scored runs, which exclude errored runs.           |
| `tests[id].passes`    | integer, 0 to `runs` | Runs that passed.                                  |
| `tests[id].errors`    | integer ≥ 0          | Runs that errored and were excluded.               |
| `tests[id].updatedAt` | string               | ISO 8601 time when this entry was last written.    |

## Test IDs

The Playwright adapter uses the test's title path joined with `>`, for example `file title > describe title > test title`. Renaming a test therefore starts a new baseline entry. That is intended, because a renamed test may test something different.

## Rules

- Readers must reject a file whose `format` is not `"cainary-baseline"`, or whose `version` is higher than they support.
- Readers must ignore unknown fields, so that later minor additions stay compatible.
- Writers sort `tests` keys by UTF-16 code unit order (the default `Array.prototype.sort` order in JavaScript), use 2-space indentation and end the file with a newline, so diffs stay small and reviewable.
- A baseline is only updated on purpose, through an explicit command or option, never as a side effect of a normal run.
