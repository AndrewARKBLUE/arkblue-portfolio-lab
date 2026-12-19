# Changelog

All notable changes to Portfolio Lab are listed here. Versions follow [Semantic Versioning](https://semver.org).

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

- **Refresh prices brings in the latest prices.** Alpha Vantage's monthly series has a row for the month in progress, dated its latest trading day. Refresh prices now fetches it for each ticker and saves it beside the finished months
- **This month so far.** A new panel under your mix shows each ticker's last full-month close, latest price and change, and the month to date for your optimized mix, an equal split, SPY and, if you entered them, what you hold. Cash is an estimate from the latest Treasury bill rate for the days gone by
- **Kept out of the math.** Your mix and every other figure still use finished months only. A partial month never enters the monthly returns, and a refresh that brings no new finished month recomputes nothing
- **Careful with your free requests.** Refresh uses 1 request for each ticker it updates. It skips tickers fetched since the latest 6 PM New York close on a trading day, and it never goes past 25 a day: if your tickers don't all fit, the oldest prices update first and a note says which ones wait until tomorrow. Opening the app is unchanged and fetches nothing mid-month
- The Prices table has a **Latest** column, the status line shows both dates ("Full months through Nov 2026. Latest prices Dec 11, 2026."), and Prices and method explains the month in progress
- Ask Claude and the results saved for a chat gain `this_month_so_far`, marked as a partial month and not a trend. The saved copy never includes what you hold, and the monthly snapshots and saved runs don't get it
- Every fetch replaces a ticker's whole saved series, because adjusted closes are rewritten after a dividend or split, and a latest price is only compared with the last full-month close from the same reply. The month in progress follows New York time, and a failed fetch never deletes saved prices
- Latest prices are for the Claude app for now. The Claude Code page and pasted prices show finished months only, and the Claude Code price loader is unchanged
- New checks cover splitting a reply (the month in progress never lands in the finished months, a December price is ignored in January, the row moves over exactly once at month end), a series rewritten after a dividend, the refresh plan and its daily limit, and that the saved month-to-date block has no holdings

## [1.5.0] - 2026-12-13

Five additions that make the app quicker to start with and more useful to come back to.

- **Import from your brokerage.** Choose or paste a positions file from Fidelity, Schwab, Vanguard or any sheet with a symbol and a value column. Read on your device: holdings are added up across accounts, money market funds count as cash, and options, bonds, CDs and pending activity are left out and named. You see what was found before anything changes, and can add missing tickers in the same step. Account numbers and names are never kept
- **Stress tests.** A new section shows the return and lowest point for the optimized mix, what you hold, a decision you're testing and SPY through the 2008 financial crisis, the early 2020 crash and 2022, from the saved monthly prices, and says where the mix had hindsight
- **Goals.** Enter a target under What could happen to see the share of replays that reach it, and the monthly amount that reaches it in half, 3 in 4 and 9 in 10 of them
- **Today's dollars.** Show outcomes, what you put in and your goal after an inflation rate you choose
- **Drift alert.** A threshold of 3, 5 or 10 points flags holdings that far from the optimized mix, in Compare and in Since last month, with the date you last updated your holdings
- Ask Claude, the results saved for a chat and the spreadsheet export include the stress tests and the goal; Ask Claude also sees your drift alert
- With today's dollars off, every existing number is unchanged. New checks cover the brokerage layouts, the stress math against a separate calculation, the goal amounts and the inflation adjustment

## [1.4.0] - 2026-12-13

Three additions for deciding what to do with your money, and a monthly habit.

- **Add without selling.** A new kind of move under Test a decision. Enter new money, and Portfolio Lab splits it across your tickers to bring you as close as possible to the optimized mix without selling anything: it puts money where you're furthest below the mix and evens out the gaps, in whole dollars that add up exactly. Optionally invest the cash you hold too. The split is listed in the note, in a new **Added ($)** column and in the export, and it follows the optimized mix when settings change. Ask Claude has a matching `plan_new_money` tool
- **Costs.** A **Yearly account fee** setting (an advisor's or platform's fee) takes the fee out of every month for every mix, the walk-forward test and the outcome range; it can't change which mix is best, so the mix is picked before it. A **One-time cost** for a decision you're testing (trading costs, tax on a sale) lowers that move's walk-forward line and outcome range from the start. Fund expense ratios are already in the prices, and the app now says so
- **Since last month and a monthly check-in.** Under your mix, Since last month compares your results with the newest saved results from an earlier month (weights, figures and any settings you changed) and lists each ticker's return last month. The saved results now include those returns, and the skill can set up a monthly check-in as a scheduled task that summarizes them, where Claude can schedule tasks
- **Share placed differently from the optimized mix**, a new row in the comparison, shows how far what you hold is from the mix, before and after a decision
- Changes shown in the comparison are now worked out from the rounded dollar amounts on screen, so they always add up
- With the yearly account fee off, the optimizer's math is exactly as before. New checks cover the new-money split (including that no other split of the same money ends closer), the one-time cost and the month-to-month comparison

## [1.3.1] - 2026-12-13

- **Hide conversation.** Once you've asked Claude something, a **Hide conversation** button folds your questions and Claude's answers away, so the rest of the app is easier to scroll. **Show conversation** brings them back, with a count of your questions, and asking a new question shows them again. Hiding doesn't clear anything: Claude still remembers the conversation

## [1.3.0] - 2026-12-13

Portfolio Lab now helps you think through an investment decision with Claude.

- **Ask Claude about your mix.** A new panel in the app answers questions about your results, with suggested questions to start. Claude reruns the optimizer with other settings or measures a change to your holdings using the app's own math, without changing your settings, and explains the trade-offs. Its ground rules keep it to explaining and comparing: it never tells you what to buy, sell or hold, says past results don't predict future returns, and mentions taxes and fees when a move involves selling. Each question uses your Claude usage; the first asks your permission. The skill now declares `sample` for this, and declares it before republishing an older copy
- **Test a decision.** Under Compare, try moving money between holdings, adding new money or selling to cash, and see your figures, the walk-forward test and the outcome range before and after, beside the optimized mix, on the charts and in the spreadsheet export. The test is saved privately with your holdings
- **Doubt past winners.** A new optional setting, off by default, that pulls each ticker's expected return part of the way toward the average of your tickers before the mix is picked, so past winners count for less. It applies to the mix, the risk-versus-return chart and the walk-forward test, and is saved with your settings and runs; Ask Claude can try it as a what-if. Off, the math is exactly as before
- **Ask about it in any chat.** Each run's results are saved in the app's storage (latest results, the mix at five risk-dial settings and a monthly snapshot, kept up to 36 months), and the skill tells Claude how to read them and answer from them, and when to suggest Portfolio Lab while you weigh a decision. What you hold is never included
- The skill's description now covers questions about Portfolio Lab's results and weighing an investment decision about stocks or ETFs
- New check of Ask Claude's ground rules, tools and saved results, run on every push; the helper check now covers testing a decision and doubting past winners. With Doubt past winners off, the optimizer's math is unchanged

## [1.2.0] - 2026-12-11

Three new features.

- **Compare with what you hold now.** Enter your current holdings in dollars or percent and see them beside the optimized mix on the same months: expected return, average loss in the worst 5% of months, swings, worst month, the walk-forward test and the outcome range, holding by holding. What you hold also shows on the risk-versus-return chart and in the walk-forward test. In the Claude app it's saved in a private part of the app's storage that only you can read, even if you share the app
- **Export to a spreadsheet.** Save your settings, mix, comparison, figures, walk-forward test and outcome range as a CSV file, or copy them as a table to paste into a spreadsheet. The Claude app uses Claude's download permission, so the skill now declares `downloads` and `user`, and declares them before republishing an older copy
- **Free-request counter.** The app shows how many of Alpha Vantage's 25 free daily requests Portfolio Lab has used today; answers Claude serves from its cache don't count. In Claude Code, the page builder keeps the count in the data file, prints it, and the status tool reports it
- New test of the counter, comparison and export helpers, run on every push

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
