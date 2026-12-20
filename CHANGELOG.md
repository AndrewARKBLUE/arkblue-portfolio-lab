# Changelog

All notable changes to Portfolio Lab are listed here. Versions follow [Semantic Versioning](https://semver.org).

## [1.9.1] - 2026-12-20

- The spreadsheet export and Copy as table mark text that a spreadsheet could run as a formula as plain text. Numbers and percentages are unchanged
- GitHub's tests use exact versions of their actions and Python packages
- The entries for 1.1 to 1.6 below are shorter

## [1.9.0] - 2026-12-17

Your mix will change: by default it is now an average, not one run of the optimizer. On the starter tickers with prices through November 2026 it goes from QQQ 30%, GLD 26%, AAPL 20%, SPY 17%, MSFT 7% to GLD 26%, MSFT 16%, SPY 15%, QQQ 12%, AAPL 11% and five smaller holdings. [docs/research.md](docs/research.md) has the tests.

- **Steadier mix**, on by default. Your months are split in half 100 ways, the optimizer runs on each of the 200 halves, and the weights are averaged. In replays of history the average gave more return for its risk on months it hadn't seen, held 9 or 10 of 10 tickers where one run held 5 or 6, and changed about half as much from year to year. The splits are drawn once, so the same prices still give the same mix. Switched off, the mix is exactly that of 1.8
- **How firm each ticker's place is**: under each weight, in how many of the halves the optimizer picked that ticker at all
- **How much the walk-forward test traded**: the share of the money it moved between holdings at each yearly re-pick. On the starter tickers the test now ends at $84,496, below the $91,181 of 1.8 and the equal split
- The mix note says that in tests on single stocks, the bad months that followed were worse than the loss shown about 6 times in 10
- The chart line, the risk ladder saved for chat and Ask Claude's what-ifs use the same method. Saved results and the export gain the setting, how often each ticker was picked and the money moved. Ask Claude is told never to present a weight as exact
- The mix now takes about a tenth of a second and the walk-forward test about a second. Small weights are shown down to 0.1%, and the tickers left out are now also listed when the mix holds cash
- Settings saved earlier get the steadier mix, and runs saved earlier load with their own method
- New checks compare the splits, every half's best mix and the average with a separate calculation in Python. The size check no longer counts the answers file the tests make

## [1.8.0] - 2026-12-17

The math behind the mix and the outcome range changes, so your mix and most figures will differ from earlier versions. On the starter tickers with prices through November 2026, the mix goes from AAPL 30%, MSFT 30%, GLD 26%, NVDA 11%, JPM 3% to QQQ 30%, GLD 26%, AAPL 20%, SPY 17%, MSFT 7%, and the middle 10-year outcome for $10,000 goes from $120,609 to $29,988. [docs/research.md](docs/research.md) has the reasons and the tests.

- **Expected returns no longer assume past winners keep winning.** Each ticker's past average is blended with a long-run estimate that uses no past average: cash now, plus a reward for the risk the ticker shares with your other tickers. Jumpy tickers and short histories lean more on the estimate. **Doubt past winners** is now set automatically by default; untick it to set the blend by hand. At 0% the mix is the one "Real past months only" gave before. A level you had set by hand is kept, but it now pulls toward the long-run estimate instead of toward the average of your tickers
- **The outcome range is centered on the expected return**, not on what the mix earned in the months it was picked from, and each replay draws its own guess at that return. Goals and monthly amounts use the same replays. In replays of US history, the earlier ranges were far too rosy and these held about as often as they should, leaning cautious
- **Real months by default, and the same answer every time.** The optimizer now uses your real months with no random draw. Before, the default was 1,000 randomly drawn scenarios, and the mix and the walk-forward result depended on the random seed
- **Generated scenarios are drawn evenly.** NVIDIA's scenario step is still under Scenarios. Every month is now used the same number of times, in mirrored pairs, about 2,400 scenarios in all, with each ticker's average set exactly. Two draws now differ by about 3% of the mix where they used to differ by about 16%. With more scenarios, this option takes a few seconds for the chart and the walk-forward test; the default takes none
- **Expected return and past return are shown separately**: in the figures, the comparison with what you hold, the spreadsheet export, saved runs and the results saved for a chat (`past_yearly_return`). Losses and swings are measured on the real months as before
- The walk-forward test picks its mixes the same new way, and says that every line shares the hindsight of today's ticker list. On the starter tickers it now ends below the equal split
- Settings saved by earlier versions move to real months, with doubt set automatically unless you had set a level. Runs saved earlier load with their own settings and are marked as showing a past return. "Since last month" leaves the expected return out when the earlier snapshot was saved before 1.8, and says why
- Ask Claude is told which return is which, and its what-ifs can set doubt by hand or automatically. The results saved for a chat gain `math`, `expected_returns`, and each ticker's long-run estimate and the share kept on its own past; `doubt_past_winners_percent` becomes `doubt_past_winners`
- New checks: `make_math_cases.py` and `check_math.js` compare the app's expected returns, scenarios, mixes and outcome ranges with a separate calculation in Python. The study itself is `tests/research/projection_study.py`; it needs returns you supply and is not run by GitHub

## [1.7.1] - 2026-12-15

Two more changes for Anthropic's plugin directory. Nothing in the app changes.

- The made-up sample prices are now a page, [docs/sample-prices.md](docs/sample-prices.md), with the same numbers in a box you can copy. The directory doesn't accept `.csv` files
- The app page no longer spells out any web address: the link crediting the bundled solver is in the README only, where the credit now says which two unused parts are left out
- New checks: every file is a kind the directory accepts, files other than images stay under its 500 KiB total, the sample prices page holds a table the app can read, and the app page spells no web address

## [1.7.0] - 2026-12-15

Changes that Anthropic's plugin directory asks for before it will list a plugin. The app in the Claude app works as before.

- **Claude Code: you now run the page builder yourself.** The built-in tool that Claude Code started in the background is gone, and so is the plugin setting that held your Alpha Vantage key. Ask Claude to set up or refresh Portfolio Lab and it gives you one command for your own terminal. The page builder asks for your key with hidden typing, sends it only to Alpha Vantage and never saves it. The plugin now starts nothing on your computer by itself
- A key saved in the plugin's settings by an earlier version is no longer read
- `--out` also takes a folder, and the page builder writes the page and its data file there
- The bundled solver (javascript-lp-solver 0.4.24) leaves out two parts the app never called: its converter for the LP text format, and its bridge to the separate lp_solve program, which was the only code that touched files or other programs. Its one very long line is wrapped. The solving code is unchanged and still matches CVXPY on all 18 reference cases
- The page with saved prices now says the page builder saved them
- `plugin.json` drops the unused `network` field
- The docs write the page's file name as plain text, and one README screenshot is saved again with the same pixels
- New checks: the version is the same in every file, the plugin declares nothing that starts on its own, the page holds no code for files or other programs, and it has no line or word of a kind the directory's validator can't read

## [1.6.0] - 2026-12-14

Latest prices for the month in progress, in the Claude app.

- **Refresh prices** fetches each ticker's latest price and keeps it beside the finished months. It uses 1 request per ticker updated, skips tickers that already have the latest close and stops at 25 requests a day
- **This month so far** shows the month to date for each ticker, your mix, an equal split, SPY and what you hold. A partial month never enters the mix or any other figure
- The Prices table has a **Latest** column, and Ask Claude and the results saved for a chat gain `this_month_so_far`, without what you hold
- Every fetch replaces a ticker's whole saved series, because adjusted closes are rewritten after a dividend or split. A failed fetch never deletes saved prices

## [1.5.0] - 2026-12-13

- **Import from your brokerage.** Read a positions file from Fidelity, Schwab, Vanguard or any sheet with a symbol and a value column, on your device. Account numbers and names are never kept
- **Stress tests** through the 2008 financial crisis, the early 2020 crash and 2022
- **Goals**: the share of replays that reach a target, and the monthly amounts that would
- **Today's dollars**: outcomes after an inflation rate you choose
- **Drift alert** for holdings 3, 5 or 10 points from the optimized mix
- Ask Claude, the saved results and the export include the stress tests and the goal

## [1.4.0] - 2026-12-13

- **Add without selling** splits new money to bring you as close as possible to the optimized mix. Ask Claude has a matching `plan_new_money` tool
- **Costs**: a yearly account fee, taken out of every figure, and a one-time cost for a decision you're testing
- **Since last month** compares your results with an earlier month's, and the skill can set up a monthly check-in
- The comparison shows the share placed differently from the optimized mix, and its changes are worked out from the rounded amounts on screen

## [1.3.1] - 2026-12-13

- **Hide conversation** folds your questions and Claude's answers away without clearing them

## [1.3.0] - 2026-12-13

- **Ask Claude about your mix**, with what-ifs run by the app's own math. It never tells you what to buy, sell or hold. The skill now declares `sample`
- **Test a decision**: see your figures before and after moving money, adding new money or selling to cash
- **Doubt past winners**, an optional setting, off by default
- **Ask about it in any chat**: the latest results and up to 36 monthly snapshots are saved for Claude, never including what you hold

## [1.2.0] - 2026-12-11

- **Compare with what you hold now**, saved in a private part of the app's storage that only you can read
- **Export to a spreadsheet** as a CSV file or a table to paste. The skill now declares `downloads` and `user`
- **Free-request counter** for Alpha Vantage's 25 free daily requests

## [1.1.2] - 2026-12-11

- The description and the app's header say the app uses the Mean-CVaR method from NVIDIA's developer example, so it doesn't read as if NVIDIA made the plugin

## [1.1.1] - 2026-12-11

- The page builder also uses certifi's list of trusted certificates when certifi is installed, which fixes certificate errors on Windows, and explains the fix for each system
- The docs cover installing Python on Windows

## [1.1.0] - 2026-12-10

- Claude Code prices come from Alpha Vantage's own MCP server instead of its web API
- The `ALPHAVANTAGE_API_KEY` environment variable is no longer read
- Added a privacy policy ([PRIVACY.md](PRIVACY.md)), example prompts and made-up sample prices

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
