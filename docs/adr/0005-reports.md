# 0005. Reports: reuse Playwright's reporters, add JSON and GitHub summaries

- Status: Accepted
- Date: 2026-12-24

## Context

The plan called for JUnit XML and HTML output. Teams already run Playwright's built-in `junit` and `html` reporters, and CI systems already read their output.

## Decision

1. **No separate JUnit or HTML reporter.** Each `reliably` call records its verdict as a test annotation of type `cainary` (ADR 0004). Playwright's `junit` reporter writes annotations as `<property name="cainary" value="...">` on the test case, and its `html` reporter shows annotations and the `cainary` JSON attachment on the test page. An end-to-end test checks the JUnit output, so a Playwright change that drops it would be noticed.
2. **`cainary/reporter` adds what Playwright lacks:**
   - `outputFile`: a JSON report with totals and, for every check, its status, trend, flakiness, pass rate, interval, p-value, counts and reason. Missing values are `null`, so every key is always present. The format is versioned (`"format": "cainary-report"`, `"version": 1`) for dashboards and scripts.
   - A Markdown table appended to `GITHUB_STEP_SUMMARY` when GitHub Actions sets it, so results appear on the job's page with failed and regressed checks first. `githubSummary: false` turns it off.

## Consequences

- No duplicate test cases in JUnit files, and no second HTML report to host.
- The JSON report is a public format: changes to it need a new version number.
