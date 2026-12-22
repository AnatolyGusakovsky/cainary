# Cainary

Statistically reliable tests for AI features, as a [Playwright Test](https://playwright.dev) plugin.

AI features give different answers on every run, so a single green test proves little. Cainary runs each AI check several times, reports the pass rate with a confidence interval, and compares it with a stored baseline so a real regression is told apart from noise.

> Status: early development. Nothing is published to npm yet.

## License

[Apache-2.0](LICENSE)
