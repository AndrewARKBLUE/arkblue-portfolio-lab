# Contributing

Thanks for helping improve Portfolio Lab.

## Report a bug or suggest an idea

Open an [issue](../../issues/new/choose) and pick the bug report or feature request form. Never include your Alpha Vantage API key.

## Project layout

| Path | What it is |
| --- | --- |
| `.claude-plugin/` | Plugin manifest, marketplace entry and icon |
| `skills/portfolio-lab/SKILL.md` | The instructions Claude follows to set up the app and to answer questions about its results |
| `skills/portfolio-lab/assets/portfolio-lab.html` | The whole app in one self-contained page |
| `skills/portfolio-lab/scripts/build_offline_page.py` | The page builder: gets prices from Alpha Vantage's MCP server and saves them inside a copy of the page |
| `skills/portfolio-lab/scripts/mcp_server.py` | The plugin's built-in tool for Claude Code: a local MCP server that runs the page builder with the key from the plugin's masked setting |
| `tests/` | Optimizer check against CVXPY, checks that the page loads nothing from other websites, of its helpers and of Ask Claude's rules and tools, and checks of the page builder, its connection to Alpha Vantage's MCP server and the built-in tool |
| docs | README screenshots and made-up sample prices for trying the app without a key |
| `PRIVACY.md` | The privacy policy |

## Run the tests

You need Python 3.10 or later and Node.js 18 or later.

```bash
pip install cvxpy numpy
cd tests
python make_cases.py        # writes cases.json with CVXPY reference answers
node check_optimizer.js     # in-browser optimizer vs CVXPY
node check_page.js          # the page loads nothing from other websites
node check_helpers.js       # the page's helpers: counter, comparison, decisions, new-money split, costs, monthly review, export
node check_ask.js           # Ask Claude's ground rules, tools and saved results
python check_loader.py      # the Claude Code price loader, against a stand-in for Alpha Vantage
python check_mcp_client.py  # the connection to Alpha Vantage's MCP server, against a local stand-in
python check_mcp_server.py  # the built-in tool: MCP handshake, tools, and the key never shown
```

From the folder above the plugin, `claude plugin validate ./arkblue-portfolio-lab` checks the plugin's structure.

## Pull requests

- Keep the page self-contained: no scripts, fonts, styles or images from other websites.
- If you change the optimizer functions, run both test scripts and say what changed in the pull request.
- Raise `version` in `.claude-plugin/plugin.json` and add a line to `CHANGELOG.md` for each release.
- Portfolio Lab is educational. Keep wording free of buy or sell recommendations, and keep Ask Claude's ground rules (`ASK_SYS` in the page) and the skill's ground rules in step: Claude explains and compares, and never tells anyone what to buy, sell or hold.
