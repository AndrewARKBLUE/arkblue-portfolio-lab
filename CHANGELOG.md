# Changelog

All notable changes to Portfolio Lab are listed here. Versions follow [Semantic Versioning](https://semver.org).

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
