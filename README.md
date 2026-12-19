<div align="center">

![Portfolio Lab icon](docs/images/icon.png)

# Portfolio Lab

**Find the mix of stocks and funds with the best return for the downside risk you choose, right inside Claude.**

[![Tests](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/actions/workflows/tests.yml/badge.svg)](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/actions/workflows/tests.yml)
[![Latest release](https://img.shields.io/github/v/release/AndrewARKBLUE/arkblue-portfolio-lab?color=ff7a1a)](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/releases)
[![MIT license](https://img.shields.io/badge/license-MIT-10223a)](LICENSE)
![Claude plugin](https://img.shields.io/badge/Claude-plugin-4fb3e8)

[Install](#install) · [Example prompts](#example-prompts) · [Claude Code](#use-it-in-claude-code) · [Without Claude](#run-it-without-claude) · [How it works](#how-it-works) · [Setup guide](SETUP.md) · [Privacy](PRIVACY.md) · [FAQ](#faq)

</div>

![Portfolio Lab showing the best mix for the chosen risk level, with expected return, average loss in the worst 5% of months, volatility and months of history used](docs/images/hero.png)

<sub>The app's default tickers and settings, run on real Alpha Vantage prices through November 2026. An example of the output, not a recommendation.</sub>

## What it does

Portfolio Lab is a Claude plugin that builds you a personal portfolio app. Pick any stocks or ETFs, turn one risk dial, and it finds the mix with the best expected return for the amount of downside you can accept. It uses the Mean-CVaR method from NVIDIA's Quantitative Portfolio Optimization developer example, solved exactly in your browser on monthly prices from your own Alpha Vantage account. It doesn't assume past winners keep winning: its expected returns and outcome range were [tested on 92 years of US returns](docs/research.md).

- **Your own tickers.** Up to 20 stocks or ETFs. Add them by symbol, or search by company name.
- **One risk dial.** Slide from "chase return" to "protect the downside", cap how much goes into any one holding, and optionally allow cash that earns the 3-month Treasury bill rate.
- **Doubt past winners, automatically.** A ticker's past average return is a weak guide to its future one. Each ticker's expected return blends its own past average with a long-run estimate: cash, plus a reward for the risk it shares with your other tickers. Jumpy tickers and short histories lean more on the estimate. You can also set the blend by hand, from past averages alone to the estimate alone.
- **A steadier mix.** One run of an optimizer piles into the few tickers that looked best in the exact months it saw. Portfolio Lab splits your months in half 100 ways, runs the optimizer on each half and averages the weights, so the mix holds more of your tickers and changes less from year to year. Each weight shows how often that ticker was picked, and the same prices always give the same mix.
- **Tested on data it never saw.** A walk-forward test re-picks the mix every 12 months using only earlier prices, then compares it with an equal split and the S&P 500 (SPY).
- **A range, not a promise.** Enter an amount and a monthly addition to see a middle, rough and strong outcome over 1 to 20 years, from 2,000 replays of your mix's past swings around its expected return, not around what it happened to earn.
- **Ask Claude about your mix.** Ask why your mix looks the way it does, or try a what-if: "What if I raise the risk dial to 70?" or "What if I move $5,000 from SPY to TLT?" Claude answers with numbers the app works out with its own tested math, explains the trade-offs, and never tells you what to buy or sell.
- **Compare with what you hold now.** Type in your current holdings in dollars or percent, and see them beside the optimized mix: return, bad-month losses, swings, the walk-forward test and the outcome range, holding by holding. What you type is saved privately, even if you share the app.
- **Test a decision before you make it.** Move money from one holding to another, add new money or sell to cash, and see your figures, the walk-forward test and the outcome range before and after the move, beside the optimized mix.
- **Add money without selling.** Say how much new money you're adding, and Portfolio Lab splits it to bring you as close as possible to the optimized mix without selling anything, so there's no tax on gains. It fills the biggest gaps first and shows each amount to the dollar.
- **Count what it costs.** Enter a yearly account fee, such as an advisor's or platform's, and every figure is shown after it; it doesn't change the mix. Add a one-time cost to a decision you're testing, such as trading costs or tax on a sale. Fund expense ratios are already in the prices, so they're counted without you entering them.
- **Ask about it in any chat.** Each run's results are saved for Claude, so you can ask "How does my Portfolio Lab mix look?" in any chat. What you hold stays private, even from Claude there.
- **A monthly check-in.** Under your mix, **Since last month** shows how the mix and its figures changed and what each ticker returned last month. Ask Claude to "set up a monthly Portfolio Lab check-in" and, where Claude can schedule tasks, it runs that summary for you early each month.
- **Import your holdings.** Choose the positions file (CSV) you download from Fidelity, Schwab, Vanguard or another brokerage, or paste it. Portfolio Lab reads it on your device, adds up each holding across accounts, counts money market funds as cash, and shows you what it found before anything changes. Account numbers are never kept.
- **Stress tests.** See how today's mix, what you hold and SPY would have come through the 2008 financial crisis, the early 2020 crash and 2022, with the return over each period and the lowest point along the way.
- **Goals.** Enter a target, such as $500,000 in 15 years, and see how many of the 2,000 replays reach it, and the monthly amount that would reach it in half, 3 in 4 and 9 in 10 of them.
- **Today's dollars.** Show every outcome after an inflation rate you choose, so long-range numbers mean what they would buy today.
- **Drift alert.** Pick a threshold, and Portfolio Lab tells you when a holding sits that many points or more from the optimized mix.
- **Export to a spreadsheet.** Save your settings, mix, comparison, test and outcome range as a CSV file for Excel, Google Sheets or Numbers, or copy them as a table to paste.
- **A counter for your free requests.** The app shows how many of Alpha Vantage's 25 free daily requests Portfolio Lab has used today, so you know how many tickers you can still add.
- **Unlimited runs.** Every calculation happens in your browser, so you can re-run the mix, the test and the outcome range as often as you like, with no daily cap and no Claude usage. Alpha Vantage requests are spent only on loading tickers, new months and Refresh prices, and Claude usage only on questions you ask Claude.
- **Stays current.** Prices, settings and saved runs are kept in your Claude account, and each finished month is added on its own. **Refresh prices** also brings in the latest price for the month in progress, shown as **This month so far**: each ticker, your mix, an equal split and SPY, month to date. A partial month stays out of the math until it ends.
- **Works in Claude Code too.** There a page builder that you run saves real prices inside a page you open in your browser, and Claude gives you the command whenever you want to refresh it.
- **Private by design.** The math runs in your browser, the page loads nothing from other websites, and prices come through your own Alpha Vantage key.

## Screenshots

**Pick your tickers and turn the dial.** The mix updates as you change the risk dial, the limit per holding, cash, the history it learns from and how much it doubts past winners.

![Amount, tickers, risk dial, holding limit, cash, history, scenario, steadier-mix and doubt-past-winners controls beside the optimized mix in percent and dollars, with how often each ticker was picked](docs/images/controls.png)

**See return against bad-month risk, then a fair test.** Every ticker, an equal split and your mix on one chart, and a walk-forward test that only ever uses earlier prices.

![Chart of return against average loss in the worst 5% of months for each ticker and the optimized mix, above a walk-forward test chart and table](docs/images/frontier-backtest.png)

**See a range of outcomes for your own amount, and set a goal.** Middle, rough and strong cases from 2,000 replays, how many of them reach your goal, and a plain note on the expected return the range is centered on.

![Middle, rough and strong outcomes for 10,000 dollars plus 200 dollars a month over 10 years, a goal of 75,000 dollars with the share of replays that reach it and the monthly amounts that would, and a fan chart](docs/images/projection.png)

**Stress-test it.** Today's weights carried through three hard stretches, beside what you hold and SPY.

![Stress tests table: return and lowest point for the optimized mix, what you hold and SPY in the 2008 financial crisis, the early 2020 crash and 2022](docs/images/stress.png)

**Ask Claude about your mix.** Tap a suggested question or type your own. Claude runs what-ifs with the app's own math and never changes your settings.

![The Ask Claude panel with suggested questions such as why the mix is weighted this way and what happens if the risk dial goes up](docs/images/ask.png)

**Compare with what you hold now, and test a decision.** Your current holdings measured on the same months as the optimized mix, side by side and holding by holding, with a decision you're considering shown before and after. Here, $5,000 of new money is split without selling anything.

![Example holdings of SPY, AAPL, TLT and cash with 5,000 dollars of new money split without selling: expected return, return in these months, average loss in the worst 5% of months, volatility, worst month, the walk-forward test and the share placed differently from the optimized mix, before and after, then each holding's weight and the dollars added](docs/images/compare.png)

<details>
<summary><strong>On a phone</strong></summary>

![Portfolio Lab on a phone screen](docs/images/phone.png)

</details>

## Install

**You need:** a paid Claude plan (Pro, Max, Team or Enterprise), Claude on the web or desktop, and a free [Alpha Vantage API key](https://www.alphavantage.co/support/#api-key).

1. **Connect Alpha Vantage.** In Claude, open **Customize**, then **Connectors**, add **Alpha Vantage** and sign in with your key. The plugin never sees your key.
2. **Add the plugin.** Open **Customize**, then **Plugins**. Click **Add**, then **Add marketplace**, then **Add from a repository**, enter `AndrewARKBLUE/arkblue-portfolio-lab` and add **Portfolio Lab**.
3. **Build your app.** In a new chat, say **"Set up Portfolio Lab."** Claude publishes your own copy of the app in your account and loads prices for the default tickers. That takes about 15 seconds.

The [setup guide](SETUP.md) covers each step, every setting and what each message means. Using Claude Code instead? See [Use it in Claude Code](#use-it-in-claude-code).

## Example prompts

| Where | Say this | What happens |
| --- | --- | --- |
| Claude app | "Set up Portfolio Lab." | Claude publishes your own copy of the app and loads prices for the 10 starter tickers |
| Claude app | "Update my Portfolio Lab." | Claude republishes the newest version over your copy; your prices, settings and saved runs carry over |
| Claude app | "Set up a monthly Portfolio Lab check-in." | Claude schedules a short summary early each month, where it can schedule tasks: last month's returns and how your mix changed |
| In the app | **Import from your brokerage**, then choose your positions file | Your holdings are filled in from the file, after you check what it found |
| In the app | Goal: $500,000, 15 years | The share of replays that reach it, and the monthly amounts that would |
| In the app | Test a decision: **Add without selling**, $5,000 | The app splits the money to get as close as possible to the optimized mix without selling, and shows before and after |
| Claude app | "How does my Portfolio Lab mix look this month?" | Claude reads your app's latest saved results and explains them, including how the risk dial would change the mix |
| Claude app | "I'm thinking of moving $5,000 from SPY into QQQ. What would that do?" | Claude shows how the move relates to your current mix and points you to Test a decision, which measures it on your own holdings |
| In the app | Ask Claude: "What if I raise the risk dial to 70?" | Claude runs the optimizer with that setting, without changing yours, and compares the two |
| Claude Code | "Set up Portfolio Lab with VOO, QQQ, TLT and GLD." | Claude gives you one command for your own terminal. It asks for your key with hidden typing and builds the page with real prices for those four funds |
| Claude Code | "Add TSLA and remove XOM in Portfolio Lab." | Claude gives you the command that changes the list. It downloads only the new ticker |
| Claude Code | "Refresh Portfolio Lab." | Claude gives you the command that downloads any new months and rebuilds the page |

In the Claude app, you add and remove tickers in the app itself, with the **Add** box or **Find by name**. Claude explains and compares; it never tells you what to buy, sell or hold.

## Use it in Claude Code

Claude Code has no artifacts, so there Portfolio Lab becomes a page file that you open in any web browser. It comes in two versions.

### With saved prices

The plugin includes a small page builder, a Python file that you run yourself in your own terminal. It gets monthly prices and 3-month Treasury bill rates from Alpha Vantage's own MCP server, the server behind the Alpha Vantage connector, with your key, and saves them inside the page. The page then works on its own, with real data and nothing to paste.

The plugin starts nothing on your computer by itself. Because you run the page builder, your key goes straight from your keyboard to Alpha Vantage: it's asked for with hidden typing, it's never saved, and it never passes through Claude.

1. **Install the plugin:**

   ```
   /plugin marketplace add AndrewARKBLUE/arkblue-portfolio-lab
   /plugin install arkblue-portfolio-lab@arkblue
   ```

2. **Say "Set up Portfolio Lab."** Claude gives you one command to copy, with your folder and tickers filled in.
3. **Paste the command into a terminal window of your own,** not into the chat. When it asks for your Alpha Vantage key, paste the key and press Enter; nothing shows as you type. It writes the page, portfolio-lab.html, and `portfolio-lab-data.json` (the saved prices) to your project folder, using about 11 Alpha Vantage requests the first time. Open the page in your browser; Claude can open it for you.
4. **Keep it current:** say "Refresh Portfolio Lab" after a month ends, or "Add TSLA to Portfolio Lab", and run the command Claude gives you. Only new months and new tickers are downloaded.

The page builder needs Python 3.8 or later and uses only Python's standard library, so there is nothing else to install. [Run it without Claude](#run-it-without-claude) lists its options, if you'd rather type the command yourself.

#### On Windows

Two things can come up the first time on Windows:

- **Windows says Python was not found.** Windows doesn't come with Python. Type `python3` in PowerShell: if Python isn't installed, Windows opens its Microsoft Store page. Install it, open a new terminal and check that `python3 --version` shows a version.
- **"Python couldn't check the security certificate of Alpha Vantage's server."** Python on Windows trusts only the certificates already in the Windows certificate store, and that can miss the one Alpha Vantage's server needs. Run this once, then run the page builder again:

  ```powershell
  python3 -m pip install --user certifi
  ```

  Portfolio Lab then uses certifi's list of trusted certificates, the same list browsers and Git use, along with Windows' own.

### Basic version

Without a key or without Python, Claude saves the page with no prices in it. It opens in any browser, and once you paste monthly prices from a spreadsheet (a date column, then one column per ticker), every chart and number works. It can't download prices, look up tickers, earn a Treasury rate on cash or keep anything after you close it.

### What each version can do

| | Claude app | Claude Code, saved prices | Basic version |
| --- | --- | --- | --- |
| Best mix, risk vs return chart, walk-forward test, outcome range | Yes | Yes | Yes, with pasted prices |
| Every setting: risk dial, holding limit, cash, history, scenarios | Yes | Yes | Yes |
| Where prices come from | Alpha Vantage, live, through your connector | Alpha Vantage, saved in the page by the page builder you run | You paste them |
| Cash earns the 3-month Treasury bill rate | Yes | Yes | No, cash earns 0% |
| Add a ticker | In the app, by symbol or company name | Ask Claude Code for the command, then run it | Paste its prices |
| New months | Added automatically | Run the page builder again | Paste again |
| Latest prices for the month in progress (This month so far) | Yes, with Refresh prices | No | No |
| Compare with what you hold now, and test a decision | Yes, saved privately | Yes, cleared when you close the page | Yes, cleared when you close the page |
| Add without selling, account fee, one-time cost | Yes | Yes | Yes |
| Since last month | Yes, compared with earlier months | Last month's returns only | Last month's returns only |
| Monthly check-in | Yes, where Claude can schedule tasks | No | No |
| Import holdings from a brokerage file | Yes, and it can add missing tickers | Yes | Yes |
| Stress tests, goals, today's dollars, drift alert | Yes | Yes | Yes, where pasted prices cover the period |
| Ask Claude in the app | Yes | No | No |
| Ask about your results in any chat | Yes, from the results the app saves | Ask in Claude Code | No |
| Export to a spreadsheet | Yes, as a CSV file or a copied table | Yes | Yes |
| Free-request counter | Requests the app used today | Requests the page builder used for this folder today | No, it makes no requests |
| Keeps settings and saved runs | Yes | No, settings reset when you reopen it | No, everything clears when you reopen it |

## Run it without Claude

You can also build the page from a terminal with no Claude at all. It's the same page builder Claude Code points you to: real Alpha Vantage prices saved inside a page that opens in any web browser. You need Python 3.8 or later and a free [Alpha Vantage key](https://www.alphavantage.co/support/#api-key).

1. **Get the files.** On this page, click **Code**, then **Download ZIP**, and unzip it (or `git clone` the repository).
2. **Open a terminal in the script's folder,** `skills/portfolio-lab/scripts`.
3. **Build the page.** It asks for your key when it needs to download prices. Typing is hidden, and the key is sent only to Alpha Vantage, never printed or saved.

   Mac or Linux:

   ```bash
   python3 build_offline_page.py --tickers SPY,AAPL --out ~/Desktop
   ```

   Windows (PowerShell):

   ```powershell
   py -3 build_offline_page.py --tickers SPY,AAPL --out "$HOME\Desktop"
   ```

   If Windows says `py` isn't recognized, your Python came from the Microsoft Store: use `python` in place of `py -3`.

4. **Open portfolio-lab.html** from your desktop in your browser.

**If it says Python couldn't check the security certificate of Alpha Vantage's server:** on a Mac with Python from python.org, open the Python folder in Applications and double-click **Install Certificates.command**. On Windows, run `py -m pip install --user certifi` (or `python -m pip install --user certifi`); the page builder uses certifi's list of trusted certificates when it's installed. Then run the command again.

The example uses 3 of your 25 free daily requests: one per ticker, plus one for Treasury bill rates. Leave out `--tickers` to start with the 10 default tickers.

The prices are also saved in `portfolio-lab-data.json` next to the page. Run the same command again later and it downloads only new months and new tickers. These options change the list or the download:

| Option | What it does |
| --- | --- |
| `--tickers VOO,QQQ,AAPL` | Replaces the list of tickers (up to 20) |
| `--add TSLA` | Adds tickers to the saved list |
| `--remove XOM` | Removes tickers from the saved list |
| `--out path/to/folder` | The folder to write the page in. Default: the current folder. A full file name works too |
| `--refresh` | Downloads every ticker again, even if its prices are current |
| `--check` | Checks Python and the app file |

## How it works

1. **Prices.** Monthly adjusted closes for your tickers, and the 3-month Treasury bill rate for cash, come from Alpha Vantage through your connector. Only the months all your tickers share are used.
2. **Expected returns.** Each ticker's past average is blended with a long-run estimate that uses no past average: what cash earns now, plus 0.35 a year for each unit of the ticker's swings that it shares with the equal-weight basket of your tickers. Set automatically, the share kept on a ticker's own past is 0.04² / (0.04² + its yearly variance / years of history): about 40% for a broad index fund with 10 years of prices, under 10% for a very jumpy stock. Set by hand, **Doubt past winners** runs from 0% (past averages alone) to 100% (the estimate alone).
3. **Scenarios.** The optimizer sees your real months, each ticker shifted by one amount so its average is its expected return; its swings and bad months keep their shape. **Generated from them (NVIDIA-style)** uses NVIDIA's scenario step instead, a Gaussian kernel density model with bandwidth 0.01 on log returns, drawn evenly: every month is used the same number of times, in mirrored pairs, about 2,400 scenarios in all.
4. **Optimization.** It picks the weights that maximize expected return minus your risk aversion times CVaR, the average loss in the worst 5% of months, with NVIDIA's scaling of the risk dial. This is a linear program, solved exactly in the browser.
5. **A steadier mix.** By default the optimization runs 200 times, on halves of your months: they are split in two at random 100 ways, each half stands in for the whole history, and the weights are averaged. The splits are drawn once and never change. **Steadier mix** off gives one run on all the months.
6. **Measurement.** Losses and swings on screen are measured on the real months. Expected return is the blended estimate, and the return over the months used is shown beside it.
7. **Looking ahead.** The outcome range replays your mix's months in 12-month chunks around its expected return. Each replay also moves that return by its own draw, because nobody knows the true average.

NVIDIA's example solves the same optimization with cuOpt on a GPU for thousands of assets, expecting each asset to keep earning its past average. At personal scale, [javascript-lp-solver](https://github.com/JWally/jsLPSolver) in the browser gives the exact answer, and with a few hundred months to learn from, past averages are the weakest input. With Doubt past winners at 0% and generated scenarios, the inputs are NVIDIA's.

### Why expected returns are blended

A [replay of history](docs/research.md) picked a mix every 12 months from the 10 years before, then looked at what followed. On 30 US industry portfolios from 1926 to 2018, outcome ranges built the old way, from the mix's own past returns, were far too rosy: 10 years on, the real result fell below the "1 in 10" rough case 38% of the time, and the middle outcome was too high by 3.9 points a year. Ranges built the new way held the real result about as often as they should (below the rough case 4% of the time, below the middle 40%), leaning cautious. On 20 large US stocks from 1990 to 2022 the old ranges missed by 14 points a year and the new ones by less than 1. Mixes picked from blended returns also did a little better over the next 12 months in both sets. On the 10 starter tickers over 2016 to 2026 the old way did better, because the same few stocks kept winning. The research note has the tables, the script and the limits.

### Why the mix is averaged

The same replay compared one run of the optimizer with the average over 200 halves. At the default dial the average gave more return for its risk over the next 12 months in 24 of 30 lists of industries and 26 of 30 lists of stocks, held 9 or 10 of 10 tickers where one run held 5 or 6, and changed about half as much from year to year. It was no worse at the other dial settings tested, except slightly at the aggressive end on the starter tickers. On the stock lists, an equal split still did best.

### Accuracy

The [tests](tests/) compare the in-browser optimizer with [CVXPY](https://www.cvxpy.org) and the HiGHS solver on 18 reference cases: 10 to 20 assets, 120 to 240 months, risk settings from 0.1 to 10, holding limits from 20% to 100%, and cash from 0% to 100%. The objective values agree to within about 1e-10. A second set compares the app's expected returns, the scenarios the optimizer sees, the mixes it picks from them, the steadier mix half by half and the outcome range with a separate calculation in Python. Other tests run the page builder against a stand-in for Alpha Vantage's MCP server, covering the rate limit, a rejected key, a missing key and unknown tickers, and check that the key never appears in any output and is never read from environment variables. All checks run on every change to this repository.

## Data and privacy

The full [privacy policy](PRIVACY.md) explains what is collected, how it's used and how long it's kept. In short: Portfolio Lab collects nothing for its developer.

- **What it sends:** ticker symbols, company-name searches and a request for 3-month Treasury yields go to Alpha Vantage through **your own** Alpha Vantage connector, using your key. When you run the page builder, in Claude Code or without Claude, they go with your key to Alpha Vantage's own MCP server (`mcp.alphavantage.co`), the server behind that connector, over HTTPS. Nothing is sent to the plugin's author or anyone else.
- **What it stores:** settings, monthly prices, Treasury rates, saved runs, the last price-loading error, and the latest results with one snapshot a month (so Claude can answer questions in a chat, and the monthly check-in can summarize them) stay in your artifact's own storage in your Claude account. Dollar amounts and the account fee you type stay there too. What you hold now, a decision you're testing and today's request count are kept in a private part of that storage that only you can read, even if you share the app; the saved results never include them. In Claude Code, prices and today's request count are saved in the page and in `portfolio-lab-data.json`, both in your folder. A spreadsheet export is a file saved on your own device.
- **Ask Claude:** when you ask a question in the app, it goes to Claude on your own account with the app's current results, including what you hold and a decision you're testing if you entered them, so Claude can answer about them. It's handled like any message you send Claude, and each question uses your Claude usage. Nothing goes to the plugin's author.
- **Your key:** in the Claude app the connector holds it. For the Claude Code page, you type it at the page builder's hidden prompt, in your own terminal. It's sent only to Alpha Vantage, never printed or saved by Portfolio Lab, and never appears in the chat.
- **What the page loads:** nothing from other websites. The optimizer library (javascript-lp-solver 0.4.24) is stored inside the page, without two parts the app never calls (its converter for a text format, and its bridge to a separate solver program), and the text uses fonts already on your device. The only requests that leave the page are the Alpha Vantage calls above, made through your connector.
- **What the plugin runs:** in the Claude app, the skill reads the bundled HTML file, sets the name of your Alpha Vantage connector in it, publishes it as an artifact and declares the page's permissions: its storage, your Alpha Vantage connector (three price tools), who is viewing (to keep your holdings private), file downloads for the spreadsheet export, asking Claude (for Ask Claude, which asks your permission the first time), and the desktop-app install button. It runs no commands there. In Claude Code, the plugin starts nothing by itself: it has no hooks, no background tools and no saved settings. Claude gives you a command for the page builder (`skills/portfolio-lab/scripts/build_offline_page.py`), and you run it in your own terminal. It asks for your key, downloads prices and writes two files to your project folder. Its only network destination is `mcp.alphavantage.co`. The plugin never installs anything. If you install certifi yourself to fix a certificate error on Windows, the page builder uses its list of trusted certificates too.

## Limits

- Alpha Vantage's free plan allows about 25 requests a day and 1 per second. Each ticker costs one request to add, one a month to update, and one each time Refresh prices updates it. The counter shows Portfolio Lab's own requests on your device's clock; requests other apps make with the same key count toward Alpha Vantage's limit too, and Alpha Vantage doesn't say exactly when its daily count resets.
- The app uses monthly prices and only the months that all your tickers share, so a young ticker shortens the history for the whole mix.
- Prices outside the US stay in their own currency.
- Results are before taxes and inflation, and before account fees unless you enter one. Fund expense ratios are already in the prices.
- Stress tests use month-end prices and today's weights; the worst day inside a month was lower, and the next crash won't look like the last ones. A ticker needs prices for the whole period to be included.
- Expected returns are estimates. They rest on two assumptions you can't set in the app: a reward of 0.35 a year per unit of shared risk, and 4% a year of doubt about how far a ticker's true return sits from that estimate. In the tests they leaned cautious on US history, and no test covers the years ahead.
- The steadier mix depends a little on its fixed draw of splits: on the starter tickers another draw moves about 3% of the money and the walk-forward result by about 2%.
- The average loss in the worst 5% of months describes the months used. In the tests, the bad months that followed were worse than shown half the time for industry baskets and 6 times in 10 for single stocks.
- The long-run estimate treats your list of tickers as a diversified basket. A list from one corner of the market, such as ten technology stocks, gets a higher estimate than it has earned the right to.
- A goal's share of replays is not a probability: the replays reuse the swings of the months your mix was picked from, and the next years can fall outside them.
- Today's dollars uses one inflation rate you choose for every year. Real inflation varies.
- The import reads the positions layouts Fidelity, Schwab and Vanguard use, and any sheet with a symbol and a value column. Brokerages change their files; if yours isn't read, paste lines like `VTI 12000` or open an issue. Options, bonds and CDs are left out and named.
- Add without selling aims at the optimized mix, which comes from past prices. It shows a way to get closer to that mix, not a recommendation to buy.
- Ask Claude can make mistakes. Its numbers come from the app, but check anything important on screen before you act on it.

## FAQ

**Is it free?**
The plugin is free and MIT licensed. Alpha Vantage's free key covers normal use; you'd only need a paid Alpha Vantage plan to load many tickers in one day.

**How many runs can I do a day?**
As many as you like. Changing any setting re-picks the mix and reruns the test and the outcome range in your browser, at no cost. Only loading prices uses Alpha Vantage's free 25 requests a day:

| Action | Alpha Vantage requests |
| --- | --- |
| First setup: 10 starter tickers plus Treasury bill rates | 11 |
| Adding a ticker, or finding one by company name | 1 each |
| A new month, once a month | 1 per ticker, plus 1 |
| Refresh prices, for the latest prices this month | 1 per ticker it updates |
| Refresh prices again before the next 6 PM New York close on a trading day | 0 |
| Any run, reopening the app, anything already saved | 0 |

With the maximum of 20 tickers, the monthly update takes 21 requests, which still fits in one day's free limit. Refresh prices never goes past the limit: if your tickers don't all fit in what's left today, it updates the ones with the oldest prices first, says which it skipped, and they update tomorrow. The app shows how many requests it has used today under the ticker list.

**Does it tell me what to buy?**
No. It shows the mix that did best in the past for the downside risk you pick, and how a move you're considering would have changed your figures. Ask Claude explains and compares the numbers, but it never tells you to buy, sell or hold anything. The decision is yours, and a licensed financial advisor can advise on your own situation.

**Does Ask Claude cost anything?**
Each question uses your Claude plan's usage, like a message in a chat. The first time, Claude asks whether Portfolio Lab may use Claude. Everything else in the app, including Test a decision, runs in your browser and uses none.

**Is my brokerage file uploaded anywhere?**
No. The app reads it in your browser. It keeps only each symbol and its dollar value, in the same private storage as holdings you type, and drops everything else, including account numbers and names. Portfolio Lab never connects to your brokerage and can't see or change your account.

**Does it count fees?**
Fund and ETF expense ratios, yes: they're taken out of a fund's price every day, so the prices Portfolio Lab uses already include them. For anything on top, such as an advisor's or platform's fee, enter it as a **Yearly account fee**. For a move you're considering, enter its trading costs or tax as a **One-time cost** under Test a decision.

**How does Add without selling decide where the money goes?**
It works out what each holding would be at your new total in the optimized mix, then puts the money where you're furthest below it, evening out the gaps as it goes. Holdings already above their share get nothing, and nothing is sold. You end as close to the optimized mix as that amount allows.

**Is what I hold now private?**
Yes. In the Claude app, the holdings you enter are saved in a private part of the app's storage that only you can read, even if you share the app with others, and even Claude can't read them from a chat. They go to Claude only with a question you ask in the app, on your own account, so it can answer about them. In Claude Code's page they aren't saved at all.

**Does it work without an Alpha Vantage key?**
Only as the [basic version](#basic-version): it works with monthly prices you paste from a spreadsheet, without live prices, search by company name, Treasury rates for cash or monthly updates. Setup explains how to get a free key. To try every chart right away, open **Prices and method** in the app and paste the made-up prices from [the sample prices page](docs/sample-prices.md).

**Can the plugin see my API key?**
In the Claude app, no: you enter the key when you connect Alpha Vantage, and the connector keeps it. In Claude Code, only the page builder that you run does: you type the key at its hidden prompt in your own terminal, and it sends it to Alpha Vantage and nowhere else, without saving it. Claude never sees your key, and it never appears in the chat.

**Does it work in Claude Code?**
Yes, on Mac, Linux and Windows. There Claude gives you a command for the plugin's page builder, which saves real prices inside a page you open in your browser. See [Use it in Claude Code](#use-it-in-claude-code) for what that version can and can't do. On Windows you need Python from the Microsoft Store, and some computers need a one-time certificate fix; see [On Windows](#on-windows).

**Is this investment advice?**
No. See the disclaimer below.

## Community

Questions, ideas and setups are welcome in [Discussions](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions):

- 🙏 [Q&A](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions/categories/q-a): setup help, settings and what a number means
- 💡 [Ideas](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions/categories/ideas): features you'd like to see
- 🙌 [Show and tell](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions/categories/show-and-tell): how you use Portfolio Lab

Found a bug? Open an [issue](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/issues/new/choose). Found a security problem? Report it privately, as [SECURITY.md](SECURITY.md) explains.

## Contributing

Pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the project layout and how to run the tests, which GitHub also runs on every pull request.

## Author

Built by Andrew Choma ([@AndrewARKBLUE](https://github.com/AndrewARKBLUE)). If Portfolio Lab is useful to you, a ⭐ star on this repository helps others find it.

## Disclaimer

Portfolio Lab is an educational tool, not investment advice. Its results come from past prices, and past returns don't predict future ones. Check any decision with a licensed financial advisor.

## Credits and license

Modeled after NVIDIA's [Quantitative Portfolio Optimization developer example](https://build.nvidia.com/nvidia/quantitative-portfolio-optimization). This plugin reimplements the published method, contains no NVIDIA code, and is not affiliated with or endorsed by NVIDIA or Alpha Vantage. Its expected returns and default scenarios differ from NVIDIA's example, as described under How it works. Linear programs are solved with [javascript-lp-solver](https://github.com/JWally/jsLPSolver) 0.4.24 (Unlicense, public domain), stored inside the page with its solving code unchanged; two parts the app never calls are left out. Market data from [Alpha Vantage](https://www.alphavantage.co) under each user's own account.

MIT License. See [LICENSE](LICENSE).

## Trademarks

ARKBLUE™ and the Portfolio Lab icon are trademarks of ARKBLUE Development LLC. The MIT license covers the code in this repository, not these names or logos. You're welcome to use, change and share the code under that license, but please give your version its own name and icon, and don't suggest that it comes from or is endorsed by ARKBLUE Development LLC or the ARKBLUE brand.
