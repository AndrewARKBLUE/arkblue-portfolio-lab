<p align="center">
  <img src=".claude-plugin/icon.png" width="96" height="96" alt="Portfolio Lab icon">
</p>

<h1 align="center">Portfolio Lab</h1>

<p align="center">
  <strong>Find the mix of stocks and funds with the best return for the downside risk you choose, right inside Claude.</strong>
</p>

<p align="center">
  <a href="https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/actions/workflows/tests.yml"><img src="https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/releases"><img src="https://img.shields.io/github/v/release/AndrewARKBLUE/arkblue-portfolio-lab?color=ff7a1a" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-10223a" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/Claude-plugin-4fb3e8" alt="Claude plugin">
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#use-it-in-claude-code">Claude Code</a> ·
  <a href="#run-it-without-claude">Without Claude</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="SETUP.md">Setup guide</a> ·
  <a href="#data-and-privacy">Privacy</a> ·
  <a href="#faq">FAQ</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.png">
  <img src="docs/images/hero.png" alt="Portfolio Lab showing the best mix for the chosen risk level, with expected return, average loss in the worst 5% of months, volatility and months of history used">
</picture>

<sub>The app's default tickers and settings, run on real Alpha Vantage prices through November 2026. An example of the output, not a recommendation.</sub>

## What it does

Portfolio Lab is a Claude plugin that builds you a personal portfolio app. Pick any stocks or ETFs, turn one risk dial, and it finds the mix with the best expected return for the amount of downside you can accept. It uses the Mean-CVaR method from NVIDIA's Quantitative Portfolio Optimization developer example, solved exactly in your browser on monthly prices from your own Alpha Vantage account.

- **Your own tickers.** Up to 20 stocks or ETFs. Add them by symbol, or search by company name.
- **One risk dial.** Slide from "chase return" to "protect the downside", cap how much goes into any one holding, and optionally allow cash that earns the 3-month Treasury bill rate.
- **Tested on data it never saw.** A walk-forward test re-picks the mix every 12 months using only earlier prices, then compares it with an equal split and the S&P 500 (SPY).
- **A range, not a promise.** Enter an amount and a monthly addition to see a middle, rough and strong outcome from 2,000 replays of past months, over 1 to 20 years.
- **Unlimited runs.** Every calculation happens in your browser, so you can re-run the mix, the test and the outcome range as often as you like, with no daily cap and no Claude messages used. Your free Alpha Vantage requests are spent only on loading new tickers and new months.
- **Stays current.** Prices, settings and saved runs are kept in your Claude account, and each finished month is added on its own.
- **Works in Claude Code too.** There Claude saves real prices inside the page, and refreshes them whenever you ask.
- **Private by design.** The math runs in your browser, the page loads nothing from other websites, and prices come through your own Alpha Vantage key.

## Screenshots

**Pick your tickers and turn the dial.** The mix updates as you change the risk dial, the limit per holding, cash and the history it learns from.

<img src="docs/images/controls.png" alt="Amount, tickers, risk dial, holding limit, cash and scenario controls beside the optimized mix in percent and dollars">

**See return against bad-month risk, then a fair test.** Every ticker, an equal split and your mix on one chart, and a walk-forward test that only ever uses earlier prices.

<img src="docs/images/frontier-backtest.png" alt="Chart of return against average loss in the worst 5% of months for each ticker and the optimized mix, above a walk-forward test chart and table">

**See a range of outcomes for your own amount.** Middle, rough and strong cases from 2,000 replays of past months, with a plain note on why the ranges lean optimistic.

<img src="docs/images/projection.png" alt="Middle, rough and strong outcomes for 10,000 dollars plus 200 dollars a month over 10 years, with a fan chart">

<details>
<summary><strong>On a phone</strong></summary>
<br>
<img src="docs/images/phone.png" width="320" alt="Portfolio Lab on a phone screen">
</details>

## Install

**You need:** a paid Claude plan (Pro, Max, Team or Enterprise), Claude on the web or desktop, and a free [Alpha Vantage API key](https://www.alphavantage.co/support/#api-key).

1. **Connect Alpha Vantage.** In Claude, open **Customize**, then **Connectors**, add **Alpha Vantage** and sign in with your key. The plugin never sees your key.
2. **Add the plugin.** Open **Customize**, then **Plugins**. Click **Add**, then **Add marketplace**, then **Add from a repository**, enter `AndrewARKBLUE/arkblue-portfolio-lab` and add **Portfolio Lab**.
3. **Build your app.** In a new chat, say **"Set up Portfolio Lab."** Claude publishes your own copy of the app in your account and loads prices for the default tickers. That takes about 15 seconds.

The [setup guide](SETUP.md) covers each step, every setting and what each message means. Using Claude Code instead? See [Use it in Claude Code](#use-it-in-claude-code).

## Use it in Claude Code

Claude Code has no artifacts, so there Portfolio Lab becomes a page file that you open in any web browser. It comes in two versions.

### With saved prices

The plugin includes a small built-in tool. It downloads monthly prices and 3-month Treasury bill rates from Alpha Vantage with your key, and saves them inside the page. The page then works on its own, with real data and nothing to paste.

1. **Install the plugin:**

   ```
   /plugin marketplace add AndrewARKBLUE/arkblue-portfolio-lab
   /plugin install arkblue-portfolio-lab@arkblue
   ```

2. **Save your free Alpha Vantage key in the plugin's settings.** Claude Code asks for it when you turn the plugin on, or run:

   ```
   /plugin configure arkblue-portfolio-lab@arkblue
   ```

   Paste the key into the masked box and save, then restart Claude Code. Claude Code keeps it in your system's secure storage, such as the Keychain on a Mac, not in a settings file. Never paste the key into the chat.

3. **Say "Set up Portfolio Lab."** The tool writes `portfolio-lab.html` and `portfolio-lab-data.json` (the saved prices) to your project folder, using about 11 Alpha Vantage requests the first time. Open the page in your browser; Claude can open it for you.
4. **Keep it current:** say "Refresh Portfolio Lab" after a month ends, or "Add TSLA to Portfolio Lab". Only new months and new tickers are downloaded.

The tool needs Python 3.8 or later, run as `python3`, and uses only Python's standard library, so there is nothing to install.

<details>
<summary><strong>Another way to give it your key</strong></summary>
<br>

If you'd rather keep the key in your terminal, or `python3` isn't available (some Windows setups), set an environment variable before starting Claude Code. Claude then runs the same price loader directly.

Mac or Linux (add the line to `~/.zshrc` or `~/.bashrc` to keep it):

```bash
export ALPHAVANTAGE_API_KEY=your_key
```

Windows (then open a new terminal):

```
setx ALPHAVANTAGE_API_KEY your_key
```

</details>

### Basic version

Without a key or without Python, Claude saves the page with no prices in it. It opens in any browser, and once you paste monthly prices from a spreadsheet (a date column, then one column per ticker), every chart and number works. It can't download prices, look up tickers, earn a Treasury rate on cash or keep anything after you close it.

### What each version can do

| | Claude app | Claude Code, saved prices | Basic version |
| --- | --- | --- | --- |
| Best mix, risk vs return chart, walk-forward test, outcome range | Yes | Yes | Yes, with pasted prices |
| Every setting: risk dial, holding limit, cash, history, scenarios | Yes | Yes | Yes |
| Where prices come from | Alpha Vantage, live, through your connector | Alpha Vantage, saved in the page by Claude Code | You paste them |
| Cash earns the 3-month Treasury bill rate | Yes | Yes | No, cash earns 0% |
| Add a ticker | In the app, by symbol or company name | Ask Claude Code | Paste its prices |
| New months | Added automatically | Ask Claude Code to refresh | Paste again |
| Keeps settings and saved runs | Yes | No, settings reset when you reopen it | No, everything clears when you reopen it |

## Run it without Claude

You can also build the page yourself from a terminal, with no Claude at all. It's the same page Claude Code makes: real Alpha Vantage prices saved inside it, opened in any web browser. You need Python 3.8 or later and a free [Alpha Vantage key](https://www.alphavantage.co/support/#api-key).

1. **Get the files.** On this page, click **Code**, then **Download ZIP**, and unzip it (or `git clone` the repository).
2. **Open a terminal in the script's folder,** `skills/portfolio-lab/scripts`.
3. **Set your key and build the page.** The key stays in your terminal and is never printed or saved.

   Mac or Linux:

   ```bash
   export ALPHAVANTAGE_API_KEY=your_key
   python3 build_offline_page.py --tickers SPY,AAPL --out ~/Desktop/portfolio-lab.html
   ```

   Windows (PowerShell):

   ```powershell
   $env:ALPHAVANTAGE_API_KEY = "your_key"
   py -3 build_offline_page.py --tickers SPY,AAPL --out "$HOME\Desktop\portfolio-lab.html"
   ```

   If Windows says `py` isn't recognized, your Python came from the Microsoft Store: use `python` in place of `py -3`.

4. **Open `portfolio-lab.html`** from your desktop in your browser.

**If it says Python couldn't check Alpha Vantage's security certificate:** your Python's certificates aren't installed yet. This is common with Python from python.org on a Mac. Open the Python folder in Applications, double-click **Install Certificates.command**, then run the command again.

The example uses 3 of your 25 free daily requests: one per ticker, plus one for Treasury bill rates. Leave out `--tickers` to start with the 10 default tickers.

The prices are also saved in `portfolio-lab-data.json` next to the page. Run the same command again later and it downloads only new months and new tickers. These options change the list or the download:

| Option | What it does |
| --- | --- |
| `--tickers VOO,QQQ,AAPL` | Replaces the list of tickers (up to 20) |
| `--add TSLA` | Adds tickers to the saved list |
| `--remove XOM` | Removes tickers from the saved list |
| `--out path/to/portfolio-lab.html` | Where to write the page. Default: `portfolio-lab.html` in the current folder |
| `--refresh` | Downloads every ticker again, even if its prices are current |
| `--check` | Checks Python and the app file, and whether a key is set, without showing the key |

## How it works

1. **Prices.** Monthly adjusted closes for your tickers, and the 3-month Treasury bill rate for cash, come from Alpha Vantage through your connector. Only the months all your tickers share are used.
2. **Scenarios.** By default the app follows NVIDIA's scenario step: a Gaussian kernel density model (bandwidth 0.01 on log returns) draws 1,000 scenario months from your real history. Choose **Real past months only** to use history alone.
3. **Optimization.** It picks the weights that maximize expected return minus your risk aversion times CVaR, the average loss in the worst 5% of months, with NVIDIA's scaling of the risk dial. This is a linear program, solved exactly in the browser.
4. **Measurement.** Every number on screen is measured on the real months, not the generated ones.

NVIDIA's example solves the same model with cuOpt on a GPU for thousands of assets. At personal scale, [javascript-lp-solver](https://github.com/JWally/jsLPSolver) in the browser gives the exact answer.

### Accuracy

The [tests](tests/) compare the in-browser optimizer with [CVXPY](https://www.cvxpy.org) and the HiGHS solver on 18 reference cases: 10 to 20 assets, 120 to 240 months, risk settings from 0.1 to 10, holding limits from 20% to 100%, and cash from 0% to 100%. The objective values agree to within about 1e-10. Other tests run the Claude Code price loader and built-in tool against a stand-in for Alpha Vantage, covering the rate limit, a rejected key, a missing key and unknown tickers, and check that the key never appears in any output. All checks run on every change to this repository.

## Data and privacy

- **What it sends:** ticker symbols, company-name searches and a request for 3-month Treasury yields go to Alpha Vantage through **your own** Alpha Vantage connector, using your key. In Claude Code, or when you run the price loader yourself, it sends ticker symbols and your key directly to Alpha Vantage (`www.alphavantage.co`) over HTTPS instead. Nothing is sent to the plugin's author or anyone else.
- **What it stores:** settings, monthly prices, Treasury rates, saved runs and the last price-loading error stay in your artifact's own storage in your Claude account. Dollar amounts you type stay there too. In Claude Code, prices are saved in `portfolio-lab.html` and `portfolio-lab-data.json` in your folder.
- **Your key:** in the Claude app the connector holds it. In Claude Code it's saved in the plugin's settings, in your system's secure storage, or in your `ALPHAVANTAGE_API_KEY` environment variable. Only the plugin's built-in tool and price loader read it, send it only to Alpha Vantage, and never print or save it. It never appears in the chat.
- **What the page loads:** nothing from other websites. The optimizer library (javascript-lp-solver 0.4.24) is stored inside the page, and the text uses fonts already on your device. The only requests that leave the page are the Alpha Vantage calls above, made through your connector.
- **What the plugin runs:** in the Claude app, the skill reads the bundled HTML file, sets the name of your Alpha Vantage connector in it, publishes it as an artifact and declares the page's permissions: its storage, your Alpha Vantage connector (three price tools), and the desktop-app install button. It runs no commands there. In Claude Code, the plugin's built-in tool (`skills/portfolio-lab/scripts/mcp_server.py`, a local MCP server) runs the price loader `build_offline_page.py` and writes two files to your project folder; if the tool isn't available, Claude runs the loader directly, which Claude Code asks you to approve. Its only network destination is `www.alphavantage.co`, declared in the plugin's manifest. Nothing installs any packages.

## Limits

- Alpha Vantage's free plan allows about 25 requests a day and 1 per second. Each ticker costs one request to add and one a month to update.
- The app uses monthly prices and only the months that all your tickers share, so a young ticker shortens the history for the whole mix.
- Prices outside the US stay in their own currency.
- Results are before taxes, fees and inflation.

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
| Any run, reopening the app, anything already saved | 0 |

With the maximum of 20 tickers, the monthly update takes 21 requests, which still fits in one day's free limit.

**Does it work without an Alpha Vantage key?**
Only as the [basic version](#basic-version): it works with monthly prices you paste from a spreadsheet, without live prices, search by company name, Treasury rates for cash or monthly updates. Setup explains how to get a free key.

**Can the plugin see my API key?**
No. In the Claude app you enter the key when you connect Alpha Vantage, and the connector keeps it. In Claude Code you save it in a masked box in the plugin's settings, and Claude Code hands it straight to the plugin's built-in tool, which sends it only to Alpha Vantage. Claude never sees it, and it never appears in the chat.

**Does it work in Claude Code?**
Yes. There Claude saves real prices inside a page you open in your browser, and refreshes them when you ask. See [Use it in Claude Code](#use-it-in-claude-code) for what that version can and can't do.

**Is this investment advice?**
No. See the disclaimer below.

## Community

Questions, ideas and setups are welcome in [Discussions](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions):

- 🙏 [Q&A](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions/categories/q-a): setup help, settings and what a number means
- 💡 [Ideas](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions/categories/ideas): features you'd like to see
- 🙌 [Show and tell](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions/categories/show-and-tell): how you use Portfolio Lab

Found a bug? Open an [issue](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/issues/new/choose). Found a security problem? Report it privately, as [SECURITY.md](SECURITY.md) explains.

## Roadmap

Ideas being considered for future versions. Comment on them, or suggest your own, in [Ideas](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions/categories/ideas).

- [ ] Show which ticker limits the shared history
- [ ] A counter of the free Alpha Vantage requests used today
- [ ] Compare the optimized mix with what you hold now
- [ ] Convert prices of non-US tickers to dollars
- [ ] An inflation-adjusted view of results
- [ ] Export results to a spreadsheet

## Contributing

Pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the project layout and how to run the tests, which GitHub also runs on every pull request.

## Author

Built by Andrew Choma ([@AndrewARKBLUE](https://github.com/AndrewARKBLUE)). If Portfolio Lab is useful to you, a ⭐ star on this repository helps others find it.

## Disclaimer

Portfolio Lab is an educational tool, not investment advice. Its results come from past prices, and past returns don't predict future ones. Check any decision with a licensed financial advisor.

## Credits and license

Modeled after NVIDIA's [Quantitative Portfolio Optimization developer example](https://build.nvidia.com/nvidia/quantitative-portfolio-optimization). This plugin reimplements the published method, contains no NVIDIA code, and is not affiliated with or endorsed by NVIDIA or Alpha Vantage. Linear programs are solved with [javascript-lp-solver](https://github.com/JWally/jsLPSolver) 0.4.24 (Unlicense, public domain), stored unchanged inside the page. Market data from [Alpha Vantage](https://www.alphavantage.co) under each user's own account.

MIT License. See [LICENSE](LICENSE).
