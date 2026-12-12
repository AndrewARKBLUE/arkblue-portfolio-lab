---
name: portfolio-lab
description: Build, refresh or update the user's Portfolio Lab app, a personal portfolio optimizer that runs as a Claude artifact on their own Alpha Vantage connector, or as a page with saved prices in Claude Code. Use when the user asks to set up, open, build, rebuild, refresh or update Portfolio Lab, add or remove its tickers, or wants a tool that finds the best mix of their stocks or ETFs for a chosen level of risk, compares a portfolio with the S&P 500 or with what they hold now, projects what an amount could grow to, or exports those results to a spreadsheet.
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

Use your Artifact tool to publish the file as a new page titled `Portfolio Lab` with the icon word `chart`. Then declare the page's capabilities, replacing `<NAME>` with the connector's display name. `user` keeps what the user holds now in a private part of the storage, and `downloads` lets them save the spreadsheet export:

```json
{
  "db": {},
  "user": {},
  "desktop": {},
  "downloads": true,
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

If the user already has a Portfolio Lab artifact (list their artifacts and look for that title), update it instead of making a second one: first declare the capabilities above on it (an older copy may lack `downloads`), then republish the new file over it with its current version. Their saved prices, settings, runs and holdings live in that artifact's storage and carry over.

## 4. Tell the user how to start

Keep it short:

1. Open the Portfolio Lab card. When Claude asks whether the app may use Alpha Vantage, choose Allow.
2. The first load pulls about 11 Alpha Vantage requests (10 starter tickers plus Treasury bill rates) and takes about 15 seconds. After that, prices are saved and each finished month is added automatically while the app is open.
3. Add any stock or ETF with the Add box, or type a company name and press Find by name. Up to 20 tickers.
4. The free Alpha Vantage plan allows about 25 requests a day and 1 per second, so add new tickers a few at a time.
5. The line under the ticker list shows how many of the 25 free requests Portfolio Lab has used today.
6. Under Compare with what you hold now, they can enter their current holdings to see them beside the optimized mix; what they enter is saved privately. Export to spreadsheet saves the results as a CSV file, after Claude asks them to confirm the download.
7. In the Claude desktop app, the Install as desktop app button gives Portfolio Lab its own window.

## In Claude Code

Here the app becomes a page file with real prices saved inside it: `portfolio-lab.html`, plus `portfolio-lab-data.json` with the saved prices, in the current project folder. Prices come from Alpha Vantage's own MCP server, the server behind the Alpha Vantage connector, with the user's own key.

**Use the plugin's built-in tool first.** Look for the Portfolio Lab tools `build_page` and `status` (their full names contain `portfolio-lab` and end in `build_page` and `status`). The tool gets the key from the plugin's settings, where the user saved it in a masked box. You never see or pass the key.

1. **Build:** call `build_page`. Pass the tickers the user asked for as `tickers` (replaces the list, such as `"VOO,QQQ,AAPL"`), `add` or `remove`; with none, it keeps the saved list, or the 10 starter tickers the first time. Up to 20 tickers. Pass `folder` only if the user wants the page somewhere other than the project folder.
2. **No key:** the tool says so. Tell the user, in one short paragraph, to get a free key at https://www.alphavantage.co/support/#api-key, run `/plugin configure arkblue-portfolio-lab@arkblue` in Claude Code, paste the key into the masked box, save, and restart Claude Code. They must never paste the key into the chat. Offer the basic version meanwhile.
3. **Report** in a few lines: where the page is, which tickers have prices and through which month, how many Alpha Vantage requests it used and how many of the free plan's 25 a day it has used in that folder today, and anything it could not load, with the tool's reason. Offer to open the page in their browser (`open` on Mac, `xdg-open` on Linux, `start` on Windows).

**Refresh and changes later:** when the user asks to refresh Portfolio Lab, add or remove tickers, or update it to a new month, call `build_page` again with the matching options. It downloads only new months and new tickers; set `refresh` only if they ask to download everything again. Use `status` to see what is saved and whether a key is available.

**Python missing on Windows:** if the tool is not available on Windows, `python3` is usually missing, since Windows doesn't come with Python. Tell the user to type `python3` in PowerShell, install Python from the Microsoft Store page that opens, open a new terminal, and restart Claude Code.

**Certificate error:** if `build_page` says Python couldn't check the security certificate of Alpha Vantage's server, pass on the fix the tool gives instead of investigating. On Windows it is `python3 -m pip install --user certifi`, then a restart of Claude Code; Portfolio Lab then uses certifi's certificate list too. You may run that one command if the user asks you to. Don't edit settings files, environment variables or certificate stores yourself; if the user would rather not install certifi, point them to the README's "On Windows" section, which describes the `SSL_CERT_FILE` setting.

**If the built-in tool is not available** (it needs `python3`), the user can run the page builder themselves in their own terminal; it asks for the key with hidden typing, so you never handle it. Give them the command with the full path to `scripts/build_offline_page.py` in this skill's folder, run with `python` or `py -3` on Windows, plus `--out` for the page in their project folder and any `--tickers`, `--add` or `--remove` they asked for. Do not run it yourself for them: it can't receive the key that way.

**Basic version, with no key or no Python:** copy `assets/portfolio-lab.html` to `portfolio-lab.html` in the project folder. It opens in a browser and works with monthly prices pasted from a spreadsheet, but it can't load prices, look up tickers or keep anything between visits.

What the page with saved prices does on its own: everything in the app's math (the mix, risk-versus-return chart, walk-forward test and outcome range, all settings) using the saved prices, plus the comparison with what the user holds now (not saved there) and the spreadsheet export. It can't load new prices or look up tickers by name; for those it tells the user to ask Claude Code. Settings reset when the page is reopened.

## Ground rules

- Portfolio Lab is an educational tool. Its numbers come from past prices and are not predictions. Do not tell the user what to buy or sell, and do not turn its results into personal investment advice; say they can check decisions with a licensed advisor.
- Never ask for, type, print or store the user's Alpha Vantage key. In the Claude app the connector holds it. In Claude Code it lives in the plugin's masked setting, and only the built-in tool reads it; when the user runs the page builder themselves, they type it at a hidden prompt. Do not read environment variables, settings or credential files to find a key.
- If the user wants a different look, more tickers or a new feature, edit the page carefully and keep the optimizer functions (`cvarHist`, `riskScale`, `solve`, `genScen`, `backtest`) unchanged unless they ask for a change to the method.
