# Changelog

All notable changes to Portfolio Lab are listed here. Versions follow [Semantic Versioning](https://semver.org).

## [1.1.2] - 2026-12-11

- The plugin's description now says it uses the Mean-CVaR method from NVIDIA's portfolio optimization developer example, so it doesn't read as if NVIDIA made the plugin
- The app's header line says the same

## [1.1.1] - 2026-12-11

Fixes found while testing the Claude Code version on Windows.

- The page builder now uses certifi's list of trusted certificates too, when certifi is installed. Python on Windows trusts only the certificates already in the Windows certificate store, which can miss the one Alpha Vantage's MCP server needs
- A certificate error now explains the fix for the system it happens on: Windows, Mac or Linux
- README, setup guide and skill: a new "On Windows" section covering how to install Python from the Microsoft Store and how to fix the certificate error, including the `SSL_CERT_FILE` setting as an alternative

## [1.1.0] - 2026-12-10

Changes made before submitting to Anthropic's plugin directory.

- Claude Code: prices now come from Alpha Vantage's own MCP server (`mcp.alphavantage.co`), the server behind the Alpha Vantage connector, instead of its web API
- The Alpha Vantage key is collected only through the plugin's masked setting. The `ALPHAVANTAGE_API_KEY` environment variable is no longer read; when you run the page builder yourself, it asks for the key with hidden typing
- Added a privacy policy ([PRIVACY.md](PRIVACY.md)), example prompts in the README, and made-up sample prices for trying the app without a key
- README images use Markdown syntax; the built-in tool's two tools declare their behavior with MCP annotations
- New test of the connection to Alpha Vantage's MCP server against a local stand-in

## [1.0.0] - 2026-12-10

First public release.

- Mean-CVaR optimizer on up to 20 stocks or ETFs, with a risk dial, a limit per holding and optional cash at the 3-month Treasury bill rate
- NVIDIA-style kernel density scenarios (1,000 per run) or real past months only
- Walk-forward test against an equal split and SPY
- Outcome range from 2,000 block-bootstrap replays for an amount and monthly addition over 1 to 20 years
- Ticker search by company name, saved runs, automatic monthly price updates and a desktop-app install button
- The page loads nothing from other websites: the optimizer library is stored inside it and it uses built-in fonts
- Claude Code support: a built-in tool saves Alpha Vantage prices and Treasury bill rates inside the page, and later runs download only new months and tickers
- The Alpha Vantage key for Claude Code is saved in a masked plugin setting, kept in the system's secure storage, with an `ALPHAVANTAGE_API_KEY` environment variable as a backup; without a key, a basic version works with pasted prices
- Tests that check the optimizer against CVXPY, check the page for outside requests, and check the Claude Code price loader and built-in tool
