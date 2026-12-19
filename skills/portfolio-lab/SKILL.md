---
name: portfolio-lab
description: Build, refresh, update or use the user's Portfolio Lab app, a personal portfolio optimizer that runs as a Claude artifact on their own Alpha Vantage connector, or as a page with saved prices in Claude Code. Use when the user asks to set up, open, build, refresh or update Portfolio Lab, add or remove its tickers, or asks about its results; when they want a tool that finds the best mix of their stocks or ETFs for a chosen level of risk, compares a portfolio with the S&P 500 or with what they hold now, projects what an amount could grow to, or exports results to a spreadsheet; when they are weighing an investment decision about stocks or ETFs (buying, selling, moving money between holdings, adding new money or rebalancing) and want to see how it would change their risk and return; or when they want a monthly Portfolio Lab check-in.
---

# Portfolio Lab

Portfolio Lab is a ready-made app: the file assets/portfolio-lab.html in this skill's folder. Do not rewrite the app or change its math: it is tested to match CVXPY to about ten decimal places.

**Pick the path first.** If you have an Artifact tool (the Claude app on the web or desktop), follow steps 1 to 4. If you have no Artifact tool but can run commands (Claude Code), follow **In Claude Code** below.

## 1. Check the Alpha Vantage connector

The app gets prices through the user's own Alpha Vantage connector. Look at your tools for one whose name contains `TIME_SERIES_MONTHLY_ADJUSTED`, for example `mcp__Alpha_Vantage_MCP_Server__TIME_SERIES_MONTHLY_ADJUSTED`.

- **Found:** the connector's display name is the part between `mcp__` and the last `__`, with underscores read as spaces. For the directory connector it is `Alpha Vantage MCP Server`.
- **Not found:** tell the user, in one short paragraph, to connect it first: get a free key at https://www.alphavantage.co/support/#api-key, then add the Alpha Vantage connector from Claude's connector directory (Customize, then Connectors) and enter the key when its sign-in page asks. If you can suggest connectors from the registry, suggest Alpha Vantage. You may still publish the app; it then works only with prices the user pastes, until the connector is added.

## 2. Prepare the page

Read the app file, assets/portfolio-lab.html, in full. It contains exactly one line `const AV='Alpha Vantage MCP Server';`. If the user's connector has a different display name, change only the text inside those quotes to that name. Change nothing else. Save the result under the same file name in your working folder.

## 3. Publish it as an artifact

Use your Artifact tool to publish the file as a new page titled `Portfolio Lab` with the icon word `chart`. Then declare the page's capabilities, replacing `<NAME>` with the connector's display name. `user` keeps what the user holds now in a private part of the storage, `downloads` lets them save the spreadsheet export, and `sample` lets them ask Claude about their results inside the app:

```json
{
  "db": {},
  "user": {},
  "desktop": {},
  "downloads": true,
  "sample": {},
  "mcp": {
    "servers": [
      {
        "server": "<NAME>",
        "tools": ["TIME_SERIES_MONTHLY_ADJUSTED", "TREASURY_YIELD", "SYMBOL_SEARCH"]
      }
    ]
  }
}
```

If the user already has a Portfolio Lab artifact (list their artifacts and look for that title), update it instead of making a second one: first declare the capabilities above on it (an older copy may lack `downloads` or `sample`), then republish the new file over it with its current version. Their saved prices, settings, runs and holdings live in that artifact's storage and carry over.

## 4. Tell the user how to start

Keep it short:

1. Open the Portfolio Lab card. When Claude asks whether the app may use Alpha Vantage, choose Allow.
2. The first load pulls about 11 Alpha Vantage requests (10 starter tickers plus Treasury bill rates) and takes about 15 seconds. After that, prices are saved and each finished month is added automatically while the app is open.
3. Add any stock or ETF with the Add box, or type a company name and press Find by name. Up to 20 tickers.
4. The free Alpha Vantage plan allows about 25 requests a day and 1 per second, so add new tickers a few at a time. **Refresh prices** brings in the latest price for the month in progress and shows it as **This month so far**, beside the results and never inside them. It uses 1 request for each ticker it updates, skips tickers that already have the latest close (new ones come in after 6 PM New York time on trading days), and stops at the daily limit, leaving the rest for tomorrow. Opening the app fetches nothing mid-month.
5. The line under the ticker list shows how many of the 25 free requests Portfolio Lab has used today.
6. Ask Claude about your mix: they can ask why the mix looks the way it does or try a what-if, and Claude answers with numbers the app works out. The first question asks whether the app may use Claude; each question uses their Claude usage.
7. Under Compare with what you hold now, they can enter their current holdings to see them beside the optimized mix, and Test a decision shows how a move would change their figures before they make it: moving money, adding new money, selling to cash, or **Add without selling**, which splits new money to bring them as close as possible to the optimized mix without selling anything. A one-time cost (trading costs and taxes) can be included. What they enter is saved privately. Export to spreadsheet saves the results as a CSV file, after Claude asks them to confirm the download.
8. **Yearly account fee** (an advisor's or platform's fee) is taken out of every figure if they enter it. Fund expense ratios are already in the prices, so they shouldn't enter those.
9. **Steadier mix** is on by default: the mix is averaged over 200 halves of their months, so it holds more tickers and changes less from year to year, and each weight shows in how many halves that ticker was picked. Off gives one run of the optimizer, as before version 1.9.
10. **Since last month**, under the mix, shows how the mix and its figures changed since an earlier month, and last month's return for each ticker.
11. **Import from your brokerage**, under Compare, fills in their holdings from the positions file (CSV) they download from Fidelity, Schwab, Vanguard or another brokerage. It's read on their device and only symbols and dollar values are kept. Never ask them to share that file or their account details with you in the chat.
12. **Stress tests** show how the mix, what they hold and SPY would have come through 2008, early 2020 and 2022. Under What could happen, a **Goal** shows how many replays reach a target and the monthly amount that would, and **In today's dollars** adjusts for inflation. A **Drift alert** flags holdings far from the optimized mix.
13. In the Claude desktop app, the Install as desktop app button gives Portfolio Lab its own window.

## Questions in a chat, and investment decisions

Each time the app finishes a run, it saves its results in its own storage so you can answer questions in any chat: `results/latest` (settings, the months used, the mix, its figures beside an equal split and SPY, each ticker's figures, the walk-forward test, the outcome range a risk ladder: the mix and figures at risk dial 0, 25, 50, 75 and 100, `last_month_returns`, each ticker's return in the last finished month, `stress_tests`, the mix and SPY through three hard periods, and, after the person presses Refresh prices, `this_month_so_far`), plus one snapshot a month in `history/<YYYY-MM>`. Saved runs are in `runs` and the settings in `settings/main`.

**When the user asks about their Portfolio Lab results,** find their Portfolio Lab artifact (list their artifacts and look for that title) and read `results/latest` with the Artifact tool's database reading (`read_db`; on some setups `db_get`, `db_list` or `db_query` with the artifact's slug). Answer from those numbers only:

- Fractions are decimals (0.125 is 12.5%). Say which months the numbers come from (`months_used`), and if `month_of_prices` is more than a month or two old, say that opening the app adds the newer months.
- `expected_yearly_return` is an estimate, not a promise: each ticker's past average blended with a long-run estimate (cash now plus a reward for the risk it shares with the other tickers; `expected_returns` says how, and each entry in `tickers` has its `long_run_estimate_yearly` and `share_kept_on_own_past`). `past_yearly_return` is what happened in the months used. Say which one you are quoting, and never present a past return as what to expect. Results saved before version 1.8 have no `math` field: their `expected_yearly_return` is a past return.
- The optimized mix's past return and risk figures are measured on the same months it was picked from, so they flatter it. The walk-forward test, which never sees the months it is tested on, is the fairer check: point to it when you compare.
- `stress_tests` hold today's weights through each period, rebalanced monthly. Where a period is inside `months_used`, the mix was picked with hindsight of it; say so. `outcome_range.goal`, if there is one, gives the share of replays that reach the person's target and the monthly amounts that would; it's not a probability of what will happen: the replays reuse past swings around an estimated return, and the next years can fall outside them. If `outcome_range.in_todays_dollars` is true, its amounts are after the assumed inflation.
- `this_month_so_far`, if it's there, is the month in progress: each ticker's latest price against its last full-month close, and the month to date for the mix, an equal split and SPY, as of `as_of`. It is a partial month. It isn't part of the optimization or any other figure, and a few days aren't a trend: say so whenever you mention it, give the date, and don't use it to explain or judge the mix. It is before any account fee and never includes what the person holds. If `as_of` isn't in the current month, or the block is missing, leave it out and say that pressing Refresh prices in the app brings in the latest prices.
- If `settings.yearly_account_fee_percent` is above 0, every figure is after that account fee; `last_month_returns` are before it. Fund expense ratios are already in the prices.
- `settings.steadier_mix` is `on` by default: the mix is the average of the optimizer's picks for 200 halves of the months (see `mix_method`). `picked_in_share_of_halves` says how firm each ticker's place is: 0.8 means it was picked in 8 of 10 halves, and one picked in few halves got in on particular months. Every weight is an average: never present a weight as exact. Results without `settings.steadier_mix` were saved before version 1.9, from one run of the optimizer.
- The risk figures come from the months used, and in tests the bad months that followed were often worse, mostly for single stocks: never present the average loss in the worst 5% of months as the worst that can happen.
- `walk_forward.money_moved_at_each_yearly_repick` is how much of the money the test moved between holdings each year. Its trading costs and taxes are not counted.
- `settings.doubt_past_winners` says how much each ticker's own past average counted: `auto` (the default) leans on the long-run estimate for jumpy tickers and short histories; a percentage was set by hand, where `0%` is past averages alone and `100%` the estimate alone. Say so when you explain the mix.
- For "what if I raise or lower the risk dial", use the risk ladder. For questions about change over time, compare the `history` snapshots.
- Don't work out a new mix or new figures yourself, and don't estimate. For any other what-if, a different ticker list or limits, send them to Ask Claude in the app, which runs the app's own math.
- Reading is all you do from a chat. Don't write to the app's storage.
- What the user holds, and their drift alert, are private to them, even from you, so you can't read them. For anything about their own holdings, point them to Compare and Test a decision, or Ask Claude, in the app.

**When the user is weighing an investment decision** about stocks or ETFs (buying, selling, moving money between holdings, adding new money, rebalancing):

1. Help with the question as usual, then offer to look at it in Portfolio Lab. If they have it, read `results/latest` and show how the decision relates to their current mix and figures. For the effect on their own holdings, tell them to enter what they hold under Compare and use Test a decision; it shows the figures, the walk-forward test and the outcome range before and after the move, beside the optimized mix, and can include a one-time cost. If they're adding money, **Add without selling** shows how to split it to get as close as possible to the optimized mix without selling, so no tax on gains.
2. If they don't have Portfolio Lab yet, offer to set it up (steps 1 to 4, or **In Claude Code** below).
3. Describe what the numbers show and the trade-offs. Don't tell them to buy, sell or hold anything, and don't say a move is right for them. Say that past results don't predict future returns, that selling can mean taxes and fees, and that a licensed financial advisor can advise on their own situation.

In Claude Code, the page with saved prices has Compare and Test a decision too, but no Ask Claude and no saved results for a chat. Answer questions there from the saved prices in `portfolio-lab-data.json`, or have the user open the page.

## Monthly check-in

When the user asks for a monthly check-in (or a monthly summary or reminder for Portfolio Lab), set it up as a scheduled task, if you can create scheduled tasks here. If you can't, say so plainly, then give them this month's check-in now by following the steps below yourself; they can ask for it again any month.

- **When:** once a month, early in the month (the 3rd works well: the month before has finished and its prices are out), at a time they choose. If they didn't say a time, use a morning time and tell them which.
- **What the task does:** each run starts fresh, so its instructions must stand on their own. Use this text:

  > Monthly Portfolio Lab check-in. Find my artifact titled Portfolio Lab and read `results/latest` and the `history` snapshots with the Artifact tool's database reading. Then write a short summary, under 200 words:
  > 1. Which month of prices the results use. If that's older than last month, start by telling me to open Portfolio Lab so it adds the newest month, and keep the rest short.
  > 2. Last month's return for each ticker, from `last_month_returns`.
  > 3. How the optimized mix and its figures changed since the previous month's snapshot, biggest weight changes first, and whether my settings changed in between.
  > 4. One line on the walk-forward test.
  >
  > Describe what the numbers show. Don't tell me to buy, sell or hold anything, and remind me that past results don't predict future returns. Don't load prices or use any Alpha Vantage requests.

- **Tell them** it reads only what the app saved, so the newest numbers appear once they open the app in the new month, and that **Since last month** in the app shows the same comparison. What they hold stays private, so the check-in can't see it.

## In Claude Code

Here the app becomes a page file with real prices saved inside it, portfolio-lab.html, plus `portfolio-lab-data.json` with the saved prices, in the current project folder. Prices come from Alpha Vantage's own MCP server, the server behind the Alpha Vantage connector, with the user's own key.

**The user runs the page builder themselves, in their own terminal.** The plugin starts nothing on its own. The page builder is `scripts/build_offline_page.py` in this skill's folder. It asks for the Alpha Vantage key with hidden typing, sends it only to Alpha Vantage and never saves it, so the key never passes through you.

1. **Give them one command to copy.** Write it out in full for their system:
   - the Python command: `python3` on Mac and Linux; on Windows `py -3`, or `python` if `py` isn't recognized
   - the full path to `scripts/build_offline_page.py` in this skill's folder, in quotes
   - `--out` and the full path of their project folder, in quotes (or another folder they ask for)
   - only if they asked for tickers: `--tickers VOO,QQQ,AAPL` (replaces the list), `--add TSLA` or `--remove XOM`. With none of these it keeps the saved list, or uses the 10 starter tickers the first time. Up to 20 tickers.
2. **Tell them how to run it,** in two or three short lines: paste the command into a terminal window of their own, not into the chat. When it asks for the key, paste it and press Enter; nothing shows while they type. A free key comes from https://www.alphavantage.co/support/#api-key. They must never paste the key into the chat.
3. **Don't run that command yourself.** It can't ask for the key that way, and the key must not pass through you. The only time you may run the page builder is with `--check` alone, which checks Python and the app file and downloads nothing.
4. **When they say it finished,** read `portfolio-lab-data.json` in that folder and report in a few lines: where the page is, which tickers have prices and through which month, and how many Alpha Vantage requests the page builder has used there today (the file's `usage` entry) of the free plan's 25 a day. If they paste a message from the page builder, explain it in plain words. Offer to open the page in their browser (`open` on Mac, `xdg-open` on Linux, `start` on Windows).

**Refresh and changes later:** when the user asks to refresh Portfolio Lab, add or remove tickers, or update it to a new month, give them the command again with the matching options. It downloads only new months and new tickers; add `--refresh` only if they ask to download everything again. To see what is saved, read `portfolio-lab-data.json`.

**After a plugin update:** the page in their folder is a copy, so it keeps the older app until they run the page builder again. If nothing needs downloading, it rebuilds the page from the saved prices without asking for the key.

**Python missing on Windows:** if Windows says Python was not found, tell the user to type `python3` in PowerShell, install Python from the Microsoft Store page that opens, open a new terminal and run the command again.

**Certificate error:** if the page builder says Python couldn't check the security certificate of Alpha Vantage's server, pass on the fix it prints instead of investigating. On Windows it is `python3 -m pip install --user certifi`, then running the page builder again; it then uses certifi's certificate list too. You may run that one install command if the user asks you to. Don't edit settings files, environment variables or certificate stores yourself.

**Basic version, with no key or no Python:** copy the app file, assets/portfolio-lab.html in this skill's folder, into the project folder under the same name. It opens in a browser and works with monthly prices pasted from a spreadsheet, but it can't load prices, look up tickers or keep anything between visits.

What the page with saved prices does on its own: everything in the app's math (the mix, risk-versus-return chart, walk-forward test and outcome range, all settings) using the saved prices, plus the comparison with what the user holds now and Test a decision (neither saved there) and the spreadsheet export. Ask Claude needs the Claude app. It can't load new prices or look up tickers by name; for those it tells the user to run the page builder again. Settings reset when the page is reopened.

## Ground rules

- Portfolio Lab is an educational tool. Its numbers come from past prices and are not predictions. Do not tell the user what to buy, sell or hold, and do not turn its results into personal investment advice; say they can check decisions with a licensed financial advisor.
- Never ask for, type, print or store the user's Alpha Vantage key. In the Claude app the connector holds it. In Claude Code the user types it at the page builder's hidden prompt, in their own terminal, and it is never saved. Do not read environment variables, settings or credential files to find a key.
- If the user wants a different look, more tickers or a new feature, edit the page carefully and keep the optimizer functions (`cvarHist`, `riskScale`, `solve`, `genScen`, `steadyParts`, `steadyPick`, `backtest`) unchanged unless they ask for a change to the method.
