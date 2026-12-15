# Privacy policy

**Portfolio Lab** · Effective December 13, 2026 · Maintained by Andrew Choma ([@AndrewARKBLUE](https://github.com/AndrewARKBLUE))

Portfolio Lab collects nothing for its developer. It has no server of its own, no analytics and no tracking. Everything it saves stays in your own Claude account or on your own computer, and the only outside service it talks to is Alpha Vantage, for market data, with your own key. When you use Ask Claude, your questions go to Claude on your own account.

## What Portfolio Lab saves, and where

| Where you use it | What is saved | Where it lives |
| --- | --- | --- |
| Claude app (web or desktop) | Your settings (including a yearly account fee, a goal and an inflation rate, if you enter them), tickers, the dollar amounts you type, saved runs, monthly prices, each ticker's latest price, Treasury bill rates, and the last price-loading error message | The storage of your own Portfolio Lab artifact, in your Claude account |
| Claude app (web or desktop) | The latest results (mix, figures, walk-forward test, outcome range, the mix at five risk-dial settings, each ticker's return last month and, after you press Refresh prices, this month's price changes so far) and one snapshot of them a month, kept up to 36 months, so Claude can answer questions about them in a chat and the app can show Since last month. They never include what you hold | The same storage |
| Claude app (web or desktop) | What you hold now (typed or imported), when you last changed it, your drift-alert threshold, and a decision you're testing (including its amount, one-time cost and whether to invest your cash), if you enter them under Compare, and the number of Alpha Vantage requests the app made today | A private part of that storage that only you can read, even if you share the app |
| Claude Code | Your tickers, the monthly prices and Treasury bill rates for them, and the number of Alpha Vantage requests made today | Two files in your project folder: `portfolio-lab.html` and `portfolio-lab-data.json` |
| Claude Code's page | What you hold now and a decision you're testing, if you enter them under Compare | Nowhere: they're cleared when you close the page |
| Any version | A spreadsheet export, if you make one | A CSV file saved on your own device, or text you copy |
| Claude Code | Your Alpha Vantage API key, if you save it in the plugin's settings | Claude Code's secure storage on your computer, such as the Keychain on a Mac |
| Run without Claude | Your tickers and their prices | The same two files, wherever you choose |

The developer never receives any of this.

**Importing from a brokerage file:** the file you choose or paste is read in your browser and isn't sent anywhere. Portfolio Lab keeps only each symbol and its dollar value, as holdings, and discards the rest, including account numbers and names. It never connects to your brokerage.

## What is sent, and to whom

- **Alpha Vantage** receives ticker symbols, company-name searches and requests for 3-month Treasury yields, so it can send back market data, together with your API key so it knows the requests are yours.
  - In the Claude app, these requests go through your own Alpha Vantage connector.
  - In Claude Code, the plugin's built-in tool sends them to Alpha Vantage's own MCP server at `mcp.alphavantage.co`, the server behind that connector.
  - When you run the page builder yourself, it does the same, with the key you type at its hidden prompt.

  Alpha Vantage handles this data under its own [privacy policy](https://www.alphavantage.co/privacy/) and [terms](https://www.alphavantage.co/terms_of_service/).
- **Anthropic** runs the Claude app and Claude Code, where the plugin runs. What you do in Claude is covered by Anthropic's own privacy policy.
  - **Ask Claude:** when you ask a question in the app, the question goes to Claude on your own account with the app's current results, including what you hold and a decision you're testing if you entered them, so Claude can answer about them. The first time, Claude asks whether the app may use Claude. Each question uses your Claude usage and is handled like any message you send Claude.
  - **In a chat:** when you ask Claude about your Portfolio Lab results, it reads the saved results described above from your artifact. It can't read what you hold.
  - **Monthly check-in:** if you ask Claude to set one up, it's a scheduled task in your own Claude account that reads the same saved results once a month. It can't read what you hold and makes no Alpha Vantage requests. You can turn it off in Claude any time.
- **No one else.** The app's page loads nothing from other websites: its optimizer library is stored inside it, and it uses fonts already on your device.

## How long data is kept

Portfolio Lab keeps nothing itself. Data in your artifact stays until you delete the artifact; the app keeps the latest 36 monthly snapshots and removes older ones. Files in your folder stay until you delete them. A key in Claude Code's settings stays until you clear it there or uninstall the plugin.

## Your API key

Portfolio Lab never asks for your key in a chat and never prints, logs or saves it. Don't share your key with anyone, including in issues or discussions. If it may have leaked, get a new one from [Alpha Vantage](https://www.alphavantage.co/support/#api-key).

## Children

Portfolio Lab is an investing tool for adults. It isn't meant for anyone under 18.

## Changes and contact

Changes to this policy appear in this file and in the [changelog](CHANGELOG.md). Questions are welcome in [Discussions](https://github.com/AndrewARKBLUE/arkblue-portfolio-lab/discussions). Report security problems privately, as [SECURITY.md](SECURITY.md) explains.
