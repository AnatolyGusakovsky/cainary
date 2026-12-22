# Cainary

Statistically reliable tests for AI features, as a [Playwright Test](https://playwright.dev) plugin.

AI features give different answers on every run, so a single green test proves little and a single red one may be noise. Cainary runs each AI check several times, reports the pass rate with a confidence interval, and compares it with a stored baseline, so a real regression is told apart from random variation.

> **Status:** early development. Nothing is published to npm yet. See [docs/PROGRESS.md](docs/PROGRESS.md).

## What it will do

- Run a check N times inside a Playwright test and pass on a pass-rate threshold, such as "at least 8 of 10".
- Report each pass rate with a 95% Wilson confidence interval, and pass^k, the chance that k runs in a row all pass.
- Store a baseline file in your repo and flag a test as **regressed** only when the drop is statistically significant.
- Provide ready-made checks: JSON schema, required facts, banned content, change-the-input (metamorphic) checks and a vendor-neutral LLM judge.
- Produce console, JUnit XML and HTML reports for CI.

## Design

- [Architecture decisions](docs/adr/README.md)
- [Baseline file format](docs/baseline-format.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[Apache-2.0](LICENSE)
