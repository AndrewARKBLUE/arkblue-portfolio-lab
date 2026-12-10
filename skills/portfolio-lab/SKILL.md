---
name: portfolio-lab
description: Build, refresh or update the user's Portfolio Lab app, a personal portfolio optimizer that runs as a Claude artifact on their own Alpha Vantage connector, or as a page with saved prices in Claude Code. Use when the user asks to set up, open, build, rebuild, refresh or update Portfolio Lab, add or remove its tickers, or wants a tool that finds the best mix of their stocks or ETFs for a chosen level of risk, compares a portfolio with the S&P 500, or projects what an amount could grow to.
---

# Portfolio Lab

Portfolio Lab is a ready-made app in `assets/portfolio-lab.html`. Do not rewrite the app or change its math: it is tested to match CVXPY to about ten decimal places.

**Pick the path first.** If you have an Artifact tool (the Claude app on the web or desktop), follow steps 1 to 4. If you have no Artifact tool but can run commands (Claude Code), follow **In Claude Code** below.

## 1. Check the Alpha Vantage connector

The app gets prices through the user's own Alpha Vantage connector. Look at your tools for one whose name contains `TIME_SERIES_MONTHLY_ADJUSTED`, for example `mcp__Alpha_Vantage_MCP_Server__TIME_SERIES_MONTHLY_ADJUSTED`.

- **Found:** the connector's display name is the part between `mcp__` and the last `__`, with underscores read as spaces. For the directory connector it is `Alpha Vantage MCP Server`.
- **Not found:** tell the user, in one short paragraph, to connect it first: get a free key at https://www.alphavantage.co/support/#api-key, then add the Alpha Vantage connector from Claude's connector directory (Customize, then Connectors) and enter the key when its sign-in page asks. If you can suggest connectors from the registry, suggest Alpha Vantage. You may still publish the app; it then works only with prices the user pastes, until the connector is added.

## 2. Prepare the page

Read `assets/portfolio-lab.html` in full. It contains exactly one line `const AV='Alpha Vantage MCP Server';`. If the user's connector has a different display name, change only the text inside those quotes to that name. Change nothing else. Save the result as `portfolio-lab.html` in your working folder.

## 3. Publish it as an artifact

Use your Artifact tool to publish the file as a new page titled `Portfolio Lab` with the icon word `chart`. Then declare the page's capabilities, replacing `<NAME>` with the connector's display name:

```json
{
  "db": {},
  "user": {},
  "desktop": {},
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

If the user already has a Portfolio Lab artifact (list their artifacts and look for that title), republish the new file over it with its current version instead of making a second one. Their saved prices, settings and runs live in that artifact's storage and carry over.

## 4. Tell the user how to start

Keep it short:

1. Open the Portfolio Lab card. When Claude asks whether the app may use Alpha Vantage, choose Allow.
2. The first load pulls about 11 Alpha Vantage requests (10 starter tickers plus Treasury bill rates) and takes about 15 seconds. After that, prices are saved and each finished month is added automatically while the app is open.
3. Add any stock or ETF with the Add box, or type a company name and press Find by name. Up to 20 tickers.
4. The free Alpha Vantage plan allows about 25 requests a day and 1 per second, so add new tickers a few at a time.
5. In the Claude desktop app, the Install as desktop app button gives Portfolio Lab its own window.

## In Claude Code

Here the app becomes a page file with real prices saved inside it: `portfolio-lab.html`, plus `portfolio-lab-data.json` with the saved prices, in the current project folder. Prices come from Alpha Vantage with the user's own key.

**Use the plugin's built-in tool first.** Look for the Portfolio Lab tools `build_page` and `status` (their full names contain `portfolio-lab` and end in `build_page` and `status`). The tool gets the key from the plugin's settings, where the user saved it in a masked box, or from their `ALPHAVANTAGE_API_KEY` environment variable. You never see or pass the key.

1. **Build:** call `build_page`. Pass the tickers the user asked for as `tickers` (replaces the list, such as `"VOO,QQQ,AAPL"`), `add` or `remove`; with none, it keeps the saved list, or the 10 starter tickers the first time. Up to 20 tickers. Pass `folder` only if the user wants the page somewhere other than the project folder.
2. **No key:** the tool says so. Tell the user, in one short paragraph, to get a free key at https://www.alphavantage.co/support/#api-key, run `/plugin configure arkblue-portfolio-lab@arkblue` in Claude Code, paste the key into the masked box, save, and restart Claude Code. They must never paste the key into the chat. Offer the basic version meanwhile.
3. **Report** in a few lines: where the page is, which tickers have prices and through which month, how many Alpha Vantage requests it used, and anything it could not load, with the tool's reason. Offer to open the page in their browser (`open` on Mac, `xdg-open` on Linux, `start` on Windows).

**Refresh and changes later:** when the user asks to refresh Portfolio Lab, add or remove tickers, or update it to a new month, call `build_page` again with the matching options. It downloads only new months and new tickers; set `refresh` only if they ask to download everything again. Use `status` to see what is saved and whether a key is available.

**If the built-in tool is not available** (it needs `python3`, which some Windows setups lack), run `scripts/build_offline_page.py` from this skill's folder instead, with `python`, then `py -3` on Windows. Run it with `--check` first; it reports whether a key is set without showing it. It reads the key only from the `ALPHAVANTAGE_API_KEY` environment variable, so if none is set, tell the user to set it themselves in their terminal before starting Claude Code (`export ALPHAVANTAGE_API_KEY=their_key` on Mac or Linux, `setx ALPHAVANTAGE_API_KEY their_key` on Windows, then a new terminal). Then run it with `--tickers`, `--add`, `--remove` or `--refresh` as above and report the same way.

**Basic version, with no key or no Python:** copy `assets/portfolio-lab.html` to `portfolio-lab.html` in the project folder. It opens in a browser and works with monthly prices pasted from a spreadsheet, but it can't load prices, look up tickers or keep anything between visits.

What the page with saved prices does on its own: everything in the app's math (the mix, risk-versus-return chart, walk-forward test and outcome range, all settings) using the saved prices. It can't load new prices or look up tickers by name; for those it tells the user to ask Claude Code. Settings reset when the page is reopened.

## Ground rules

- Portfolio Lab is an educational tool. Its numbers come from past prices and are not predictions. Do not tell the user what to buy or sell, and do not turn its results into personal investment advice; say they can check decisions with a licensed advisor.
- Never ask for, type, print or store the user's Alpha Vantage key. In the Claude app the connector holds it. In Claude Code it lives in the plugin's settings or the user's environment, and only the built-in tool or the script reads it. Do not echo the variable, read the settings files or read the key any other way.
- If the user wants a different look, more tickers or a new feature, edit the page carefully and keep the optimizer functions (`cvarHist`, `riskScale`, `solve`, `genScen`, `backtest`) unchanged unless they ask for a change to the method.
