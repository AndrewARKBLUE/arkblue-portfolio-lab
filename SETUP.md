# Portfolio Lab setup guide

## What Portfolio Lab is

Portfolio Lab is a free Claude plugin that builds you a personal portfolio app: pick any stocks or ETFs, turn a risk dial, and it finds the mix with the best return for the downside risk you choose. It uses the Mean-CVaR method from NVIDIA's Quantitative Portfolio Optimization example, solved in your browser, on monthly prices from your own Alpha Vantage account.

The app shows your mix in dollars, a range of possible outcomes, a risk-versus-return chart and a walk-forward backtest against an equal split and the S&P 500. You can ask Claude about your mix inside the app, compare the mix with what you hold now, test a decision before you make it, and export your results to a spreadsheet. It saves your settings and runs, adds each new month of prices by itself, and shows how many of your free Alpha Vantage requests it has used today.

You can run it as often as you like. Every calculation happens in your browser, with no daily cap and no Claude usage; your free Alpha Vantage requests go only to loading new tickers, new months and the latest prices when you press Refresh prices, and your Claude usage only to questions you ask Claude.

**What you need**

- A paid Claude plan (Pro, Max, Team or Enterprise), which plugins require
- A free Alpha Vantage API key (Step 1)
- About 10 minutes

## Step 1: Get a free Alpha Vantage API key

Alpha Vantage supplies the prices. Its free key costs nothing.

1. Go to [alphavantage.co/support/#api-key](https://www.alphavantage.co/support/#api-key).
2. Pick the description that fits you, enter your email and request the free key.
3. Copy the key and keep it somewhere safe. You paste it once, in Step 2. Never paste it into a chat with Claude.

## Step 2: Connect Alpha Vantage in Claude

1. In Claude, open **Customize** in the left sidebar and go to **Connectors**.
2. Find **Alpha Vantage MCP Server** in the directory and add it.
3. When its sign-in page opens, paste your API key and authorize access.

Portfolio Lab uses three of the connector's tools: monthly adjusted prices, the 3-month Treasury yield and symbol search.

If you prefer, you can add it as a custom connector instead with the URL `https://mcp.alphavantage.co/mcp`. Whatever name you give it, Portfolio Lab's setup adapts to it.

## Step 3: Install the Portfolio Lab plugin

**From Claude's directory** (once it's listed): **Customize**, then **Plugins**, then **Discover**. Select **Portfolio Lab** and click **Add**.

**From GitHub** (works now):

1. Open **Customize** and go to **Plugins**.
2. Click **Add**, then **Add marketplace**, then **Add from a repository**.
3. Enter `AndrewARKBLUE/arkblue-portfolio-lab`, then add **Portfolio Lab** from that marketplace.

**In Claude Code:** see [Using Portfolio Lab in Claude Code](#using-portfolio-lab-in-claude-code) below.

## Step 4: Ask Claude to build your Portfolio Lab

1. In a new chat in the Claude app (web or desktop), ask: **Set up Portfolio Lab.**
2. Claude publishes your own copy of the app as an artifact, connected to your Alpha Vantage connector. Only you can see it unless you share it.
3. Open it. When Claude asks whether the app may use Alpha Vantage, choose **Allow**.
4. The first load uses about 11 Alpha Vantage requests (10 starter tickers plus Treasury bill rates) and takes about 15 seconds. The line under the big numbers shows progress, then "Prices through" the latest finished month.

After that, prices are saved, and each finished month is added automatically whenever the app is open, at one request per ticker per month. **Refresh prices** also brings in the latest price for the month in progress (see [This month so far](#this-month-so-far)). Each time a run finishes, the app saves its results so you can ask about them in any chat (see [Ask Claude](#ask-claude)). In the Claude desktop app, **Install as desktop app** gives Portfolio Lab its own window and icon. To get a newer version of the app later, ask Claude: **Update my Portfolio Lab.** Your saved prices, settings and runs carry over.

## Using Portfolio Lab in Claude Code

Claude Code has no artifacts, so Portfolio Lab becomes a page file that you open in your web browser. The plugin includes a small page builder that you run yourself, in your own terminal. It gets prices from Alpha Vantage's own MCP server, the server behind the Alpha Vantage connector, with your key, and saves them inside the page. The plugin starts nothing on your computer by itself.

1. Get a free Alpha Vantage key (Step 1).
2. Install the plugin: run `/plugin marketplace add AndrewARKBLUE/arkblue-portfolio-lab`, then `/plugin install arkblue-portfolio-lab@arkblue`.
3. Ask: **Set up Portfolio Lab.** Claude gives you one command to copy, with your folder and tickers filled in.
4. Paste the command into a terminal window of your own, not into the chat. When it asks for your Alpha Vantage key, paste the key and press Enter. Nothing shows as you type, and the key is sent only to Alpha Vantage and never saved. The page builder writes the page, portfolio-lab.html, and `portfolio-lab-data.json` (the saved prices) to your project folder, using about 11 Alpha Vantage requests the first time.
5. Open the page in your browser. Claude can open it for you.

Later, ask **Refresh Portfolio Lab** after a month ends, or **Add VOO to Portfolio Lab** to change tickers, and run the command Claude gives you. Only new months and new tickers are downloaded. Never paste your key into the chat.

The page builder needs Python 3.8 or later and uses only Python's standard library. The page with saved prices does all the app's math and every setting, and cash earns the Treasury bill rate. It can't download prices or look up tickers itself, and settings reset when you reopen it.

**On Windows**, two things can come up the first time:

- **Windows says Python was not found.** Windows doesn't come with Python. Type `python3` in PowerShell: if Python isn't installed, Windows opens its Microsoft Store page. Install it, open a new terminal and check that `python3 --version` shows a version.
- **"Python couldn't check the security certificate of Alpha Vantage's server."** Python on Windows trusts only the certificates already in the Windows certificate store, which can miss the one Alpha Vantage's server needs. Run `python3 -m pip install --user certifi` once, then run the page builder again. Portfolio Lab then uses certifi's list of trusted certificates too.

The README's "Run it without Claude" section lists the page builder's options, if you'd rather type the command yourself.

Without a key or without Python, Claude saves the basic version instead: the same page with no prices in it. Paste monthly prices from a spreadsheet under **Prices and method** (a date column, then one column per ticker) and every chart works. It can't download prices, look up tickers, earn a Treasury rate on cash or keep anything after you close it.

## Add your own tickers

Portfolio Lab starts with 10 tickers: SPY, QQQ, VNQ, TLT, GLD, AAPL, MSFT, NVDA, JPM and XOM. Change them any time under **Tickers**:

- **Add a ticker:** type it, such as VOO or AMZN, and press **Add**.
- **Find by name:** type a company or fund name, such as Tesla or Vanguard, and press **Find by name**. Tap a result to add it. Each result shows its type, market and currency.
- **Remove a ticker:** press the × on its chip.

What to know:

- You can hold up to 20 tickers.
- US stocks and ETFs work, and so do many international listings. Those carry a market suffix, such as `.LON` for London or `.TRT` for Toronto, and their prices stay in their own currency.
- Each ticker needs at least 2 years of monthly prices. The app uses only the months that all your tickers share, so one recent listing shortens the history for the whole mix. The walk-forward test needs 7 shared years.
- Each new ticker uses one Alpha Vantage request. The line under the ticker list shows how many of your 25 free daily requests Portfolio Lab has used today.

## Ask Claude

**Ask Claude about your mix**, under your mix, answers questions about your results. Tap a suggested question or type your own, such as:

- Why is my mix weighted this way?
- What if I raise the risk dial to 70?
- What if I cap any one holding at 20%, or allow 10% cash?
- What if I move $5,000 from SPY to TLT?
- What changed since last month?

Claude answers with numbers the app works out with its own math: it can rerun the optimizer with other settings or measure a change to your holdings, without changing your own settings. It explains what the numbers show and the trade-offs, but it never tells you what to buy, sell or hold.

- The first time, Claude asks whether Portfolio Lab may use Claude. Choose **Allow** to use Ask Claude.
- Each question uses your Claude plan's usage, like a message in a chat. Answers that run what-ifs can take up to a minute; **Stop** ends one.
- **Hide conversation** folds your questions and Claude's answers away so the rest of the app is easier to scroll. **Show conversation** brings them back, and asking a new question shows them again. Hiding doesn't clear anything, so Claude still remembers what you asked.
- Claude can make mistakes. Check important numbers on screen before you act on them.
- If the app says Ask Claude isn't turned on, your copy is older than this feature: ask Claude to **Update my Portfolio Lab**.

**In any chat**, you can also ask things like "How does my Portfolio Lab mix look this month?" Claude reads the results the app saved: the mix, its figures, the walk-forward test, the outcome range, and the mix at five risk-dial settings. What you hold is private even from Claude there, so for questions about your own holdings, use Compare and Test a decision, or Ask Claude, in the app.

Ask Claude works only in the Claude app. Claude Code's page has everything else, including Compare and Test a decision.

## Compare with what you hold now

Under **Compare with what you hold now**, type what you hold today in any of your tickers and in cash, in dollars or percent (pick under **Enter as**). Portfolio Lab measures it on the same past months as the optimized mix and shows the two side by side: expected yearly return, the return over those months, average loss in the worst 5% of months, yearly swings, worst month and the walk-forward test, then each holding's weight in both. What you hold also appears as an orange ring on the risk-versus-return chart, as a dashed line in the walk-forward test, and in the note under What could happen.

- To include a holding that isn't in your tickers, add it as a ticker first.
- Percentages that don't add up to 100 are scaled to 100, and the app says so.
- In the Claude app, what you enter is saved in a private part of the app's storage that only you can read, even if you share the app. In Claude Code's page it's cleared when you close the page.
- The comparison shows the difference between the two mixes, not a recommendation to trade. Selling can mean taxes and fees.

### Test a decision

Under what you hold, **Test a decision** shows what a move would do before you make it:

| Move | What it does |
| --- | --- |
| Move money | Takes an amount out of one holding and puts it into another ticker or cash |
| Add new money | Adds an amount to one ticker or cash. Your holdings must be in dollars |
| Sell to cash | Takes an amount out of one holding and keeps it as cash |
| Add without selling | Splits new money across your tickers to bring you as close as possible to the optimized mix, without selling anything. Your holdings must be in dollars. Tick **Also invest the cash you hold** to put your cash to work too |

**One-time cost** (in dollars) is what making the move would cost you once: trading costs, and any tax you'd owe on a sale. The move's line in the walk-forward test and its outcome range start that much lower. It needs your holdings in dollars.

**Add without selling** works out what each holding would be at your new total in the optimized mix, then puts the money where you're furthest below it, evening out the gaps; holdings already above their share get nothing. The note lists the split, largest first, and the holding table gets an **Added ($)** column. The split follows the optimized mix, so it updates when you change a setting. A new row, **Share placed differently from the optimized mix**, shows how far you are from it before and after.

Pick the move, the amount and the holdings, then press **Test it**. The comparison gets **After the move** and **Change** columns, and the move appears as a dashed ring on the risk-versus-return chart, a dotted line in the walk-forward test and a line in the note under What could happen. Amounts are in dollars or percentage points, the same as your holdings. If you move more than you hold, the app moves all of it and says so. **Clear** removes the test; it's saved privately with your holdings in the Claude app. The test shows how the move would have done on past months, not a recommendation to make it.

### Import from your brokerage

Instead of typing, press **Import from your brokerage** and choose the positions file your brokerage lets you download, or paste its contents:

- At Fidelity, Schwab, Vanguard and most other brokerages, open the page that lists your positions or holdings, look for **Download** or **Export**, and pick CSV.
- Any sheet with a Symbol or Ticker column and a value column works (or shares and a price), and so do plain lines like `VTI 12000`.

Portfolio Lab shows what it found first: each holding added up across accounts, cash (money market funds count as cash), anything it left out and why (options, bonds, CDs, pending activity), and which holdings aren't tickers in the app yet. Then choose **Use these holdings**, or **Use them and add the tickers**, which uses one Alpha Vantage request per new ticker. Holdings that aren't tickers yet keep their dollars but stay out of the comparison until you add them.

The file is read on your device. Only symbols and dollar values are kept; account numbers and names never are. Importing replaces what you entered before and clears a decision you were testing. Import again whenever you want the numbers current.

### Drift alert

Under your holdings, **Drift alert** tells you when any holding's share is a set number of points (3, 5 or 10) or more from the optimized mix, biggest gap first, and when you last updated your holdings. It also appears in Since last month. Your holdings only change when you update or import them, so the alert is as current as they are. It marks a difference, not a signal to trade. Choose **Off** to hide it.

## Stress tests

**Stress tests** shows how today's weights would have come through three hard stretches: the 2008 financial crisis (November 2007 to February 2009), the early 2020 crash (January to March 2020) and 2022 (the full year). For the optimized mix, what you hold, a decision you're testing and SPY, it gives the return over the period, with dividends, and the lowest point along the way.

- Weights are held the whole way and rebalanced every month, after your account fee if you entered one.
- It uses month-end prices, so the worst day inside a month was lower than shown.
- A column needs prices for every holding through the whole period. If a ticker is too new, the cell says which one.
- Where a period falls inside the months your mix was picked from, the note says so: the mix had hindsight there.

## Goals and today's dollars

Under **What could happen**:

- **Goal:** enter a target amount. Portfolio Lab shows the share of the 2,000 replays that reach it in your Years ahead, and the monthly amount that would reach it in half, 3 in 4 and 9 in 10 of them, starting from your Amount to invest. If you entered holdings, it also shows the share for what you hold. These are replays of your mix's past swings around its expected return, not a forecast.
- **In today's dollars:** tick it and set **Inflation a year** (2.5% to start). Every outcome, what you put in and your goal are then in today's buying power. It's one rate for every year, and the monthly amounts aren't raised with inflation.

## This month so far

Your mix and every figure use finished months only. To see how the month in progress is going, press **Refresh prices**. Portfolio Lab fetches each ticker's latest price from Alpha Vantage and shows **This month so far** under your mix:

- each ticker's last full-month close, its latest price and the change between them
- the month to date for your optimized mix, an equal split and SPY, and for what you hold if you entered it (with the dollar change when your holdings are in dollars)

This is a partial month. It isn't used to pick your mix or in any other figure, and a few days aren't a trend. Prices are adjusted for dividends and splits, changes are before any account fee, and cash is an estimate: the latest Treasury bill rate for the days gone by. The status line shows both dates, for example "Full months through Nov 2026. Latest prices Dec 11, 2026.", and the Prices table under **Prices and method** has a **Latest** column.

What Refresh prices costs:

- 1 Alpha Vantage request for each ticker it updates.
- Nothing for a ticker that's already up to date. New end-of-day prices come in after 6 PM New York time on trading days, so pressing it twice in one evening uses no requests the second time.
- It never goes past the 25 free requests a day. If your tickers don't all fit in what's left today, it updates the ones with the oldest prices first and tells you which it skipped; those update tomorrow.

Opening the app doesn't fetch latest prices; only Refresh prices does. When the month ends, its final price joins the finished months automatically, and the panel moves on to the new month after your next refresh. Latest prices are in the Claude app only: the Claude Code page and pasted prices show finished months.

## Since last month and the monthly check-in

Under your mix, **Since last month** compares your results with the newest saved results from an earlier month: each holding's weight then and now, biggest change first, the figures then and now, and which settings you changed in between, since part of a change can come from those. It also lists what each ticker returned last month, before any account fee. Before there's an earlier month to compare with, it shows last month's returns only.

For a summary like this each month, ask Claude: **Set up a monthly Portfolio Lab check-in.** Where Claude can schedule tasks, it sets one up for early each month (the 3rd works well, once the month's prices are out). Each check-in reads the results the app saved, so open Portfolio Lab in the new month to add the newest prices; if you haven't yet, the check-in says so. It never sees what you hold and never uses your Alpha Vantage requests.

## Export to a spreadsheet

Under your mix, **Export to spreadsheet** saves a CSV file with your settings, the mix, the comparison with what you hold and a decision you're testing, the figures, the walk-forward test and the outcome range. It opens in Excel, Google Sheets or Numbers. In the Claude app, Claude asks you to confirm the download. **Copy as table** copies the same results so you can paste them straight into a spreadsheet.

If the app says downloads aren't turned on, your copy is older than this feature: ask Claude to **Update my Portfolio Lab**.

## What each setting does

| Setting | What it does | Good starting point |
| --- | --- | --- |
| Amount to invest, Add each month | Shows each holding in dollars and sizes the outcome range under What could happen | Your own numbers |
| Risk dial | Left chases return, right protects against bad months. Presets: Aggressive, Balanced, Cautious | Balanced |
| Most in any one holding | The cap on any single ticker | 30% |
| Cash allowed | 0% to 100%. Cash earns the 3-month US Treasury bill rate of each past month, so cautious settings lean toward cash for honest reasons | 0%, fully invested |
| History to learn from | How many past years the optimizer uses: 5, 10, 15 or 20 | 10 years |
| Scenarios | Your real past months, or scenario months generated from them the way NVIDIA's example does (about 2,400, drawn evenly so every month counts the same) | Your real past months |
| Steadier mix | On by default: your months are split in half 100 ways, the optimizer runs on each half, and the weights are averaged. The mix holds more of your tickers and changes less from year to year. Off gives one run of the optimizer, as before version 1.9 | On |
| Yearly account fee | Off by default. An advisor's or platform's yearly fee on your whole account, such as 0.25 for 0.25%. It's taken out of every month for every mix, the walk-forward test and the outcome range, so it lowers the figures but doesn't change the mix. Leave out fund expense ratios: they're already in the prices | Your own fee, if you pay one |
| Doubt past winners | Set automatically by default: each ticker's expected return blends its past average with a long-run estimate (cash plus a reward for the risk it shares with your other tickers), leaning on the estimate for jumpy tickers and short histories. Untick **Set automatically** to set it by hand: 0% expects every ticker to keep earning its past average, 100% uses the estimate alone. Losses and swings on screen are always measured on the real months | Set automatically |

Doubting past winners is a judgment about whether the next years will look like the last ones. In [replays of 92 years of US returns](docs/research.md), blended expected returns gave outcome ranges that held far better than past averages did, and slightly better mixes. On the 10 starter tickers through November 2026, past averages alone would have done better in the walk-forward test, because the big tech stocks that led kept leading. Set it by hand and compare the walk-forward test and the outcome range before you rely on either.

Two more controls: **Years ahead** under What could happen sets the outcome horizon from 1 to 20 years, and **Save this run** keeps a mix you want to come back to.

## Limits and troubleshooting

Alpha Vantage's free plan allows about 25 requests a day and 1 request per second. Saved prices cost nothing to reopen, and Refresh prices uses one request for each ticker it updates. The app's counter shows Portfolio Lab's own requests today, on your device's clock; requests other apps make with the same key count toward the limit too.

| Message | What it means | What to do |
| --- | --- | --- |
| Alpha Vantage free-plan limit reached for now | You hit the daily limit or sent requests too fast | Wait a minute and press Refresh prices; if it repeats, try again tomorrow |
| Add the Alpha Vantage connector in claude.ai Settings → Connectors | The connector isn't connected to your account | Do Step 2 |
| Reconnect Alpha Vantage in claude.ai Settings → Connectors | The connector's sign-in expired | Reconnect it under Customize, then Connectors |
| Alpha Vantage is not allowed for this app yet | You declined the app's request to use the connector | Press Refresh prices and choose Allow |
| Alpha Vantage doesn't know this ticker | The symbol isn't one Alpha Vantage recognizes | Remove it, type the company name and press Find by name |
| Less than 2 years of monthly prices | The ticker is too new | Choose an older ticker or wait |
| Needs at least 7 years of prices shared by all your tickers | A young ticker is shortening the shared history | Remove it to see the walk-forward test |
| Connectors are not available in this view | The page was opened outside the Claude app | Open it in Claude on the web or desktop, or paste monthly prices under Prices and method |
| Ask Claude isn't turned on for this copy of the app | Your copy is older than Ask Claude | Ask Claude to **Update my Portfolio Lab**, then reopen it |
| Ask Claude is off because Portfolio Lab wasn't allowed to use Claude | You declined the app's request to use Claude | Reopen the app and choose Allow when asked |
| You've reached your Claude usage limit for now | Your Claude plan's usage limit was reached | Try again later; the rest of the app keeps working |

## Disclaimer

Portfolio Lab is an educational tool, not investment advice. Its results come from past prices, and past returns don't predict future ones. It never tells you what to buy, sell or hold. Check any decision with a licensed financial advisor.
