# Tests

These scripts are for developers. The plugin never runs them, and GitHub runs them on every push and pull request.

| Script | What it checks |
| --- | --- |
| `make_cases.py` | Writes `cases.json`: 18 reference answers from CVXPY, a standard Python optimization library, using the HiGHS solver |
| `check_optimizer.js` | Loads the optimizer functions and the bundled javascript-lp-solver straight from the app page (skills/portfolio-lab/assets/portfolio-lab.html) and compares each answer with CVXPY's |
| `make_math_cases.py` | Writes `math_cases.json`: expected returns for four doubt settings, generated scenarios, five mixes, six steadier mixes and three outcome ranges, worked out in Python (numpy and SciPy's HiGHS) from their description |
| `check_math.js` | Loads the same functions from the app page and compares them with those answers: expected returns and how unsure a mix's average is, the scenarios per month for each length of history, generated scenarios number for number (the same random numbers, every month used equally, in mirrored pairs), the scenarios the optimizer sees, the mix it picks from them, the steadier mix (the 100 splits month for month, a half's expected returns, every half's best mix, the average and how often each ticker was picked), and the outcome range and goal amounts from 2,000 replays |
| `research/projection_study.py` | Not a test: the study behind the expected returns, the outcome range and the steadier mix, described in [docs/research.md](../docs/research.md). It needs monthly returns you supply and is not run by GitHub; the steadier-mix part takes about an hour on the industry data |
| `check_page.js` | Checks that the page loads nothing from other websites and spells no web address, that its bundled solver works and holds no code for files or other programs, and that the page has no very long line and no word that reads as an oversized shell brace list, which the plugin directory's validator refuses |
| `check_helpers.js` | Checks the page's helpers for the free-request counter, the comparison with what you hold now (weights from dollars or percent), testing a decision (moves, new money, selling to cash, amounts above what you hold, plain reasons when a move can't be tested), adding money without selling (every dollar placed, nothing sold, the biggest gaps filled first, and no other split of the same money ending closer), a one-time cost, what changed since last month, importing holdings (sample Fidelity, Schwab and Vanguard positions files with made-up numbers, plain lines, totals across accounts, cash funds, what is left out, and that account numbers are never kept), stress periods, goals and their monthly amounts, today's dollars, drift, latest prices (New York time, splitting a reply so the month in progress never lands in the finished months, a December price ignored in January, the month-end rollover, a series rewritten after a dividend, the month-to-date math, and the refresh plan with its 6 PM cutoff and daily limit), expected returns (0% keeps past averages and 100% the long-run estimate, the estimate uses no past average and is never below cash, jumpier tickers and shorter histories keep less of their past, moving the months keeps their shape, the input is never changed), the steadier mix (the splits, a half standing in for the whole history, the average and the share of the halves that held each ticker, how much of the money moves between picks) and the spreadsheet export (sections, columns, number formats) |
| `check_ask.js` | Checks Ask Claude as written in the page: its ground rules (no buy, sell or hold advice; past results don't predict future returns; taxes and fees; a weight is never exact; the bad-month figure is not the worst that can happen), that its tools only read results, run what-ifs or work out a new-money split and stay within the platform's size limits, its messages when Claude can't answer, that the results saved for a chat leave out what you hold (the month-to-date block included, run with made-up holdings), and that the skill declares `sample` |
| `check_loader.py` | Runs the Claude Code price loader against a stand-in for Alpha Vantage: first build, no re-download in the same month, added and removed tickers, unknown tickers, the rate limit, a rejected key, a missing key, the daily request count, the certificate fix message for Windows, Mac and Linux, the optional certifi certificate list, writing into a folder given with `--out`, and that the key is never printed or read from the environment |
| `check_mcp_client.py` | Runs the page builder against a stand-in for Alpha Vantage's MCP server on this computer: the handshake, session id, replies as JSON or server-sent events, tool errors, the rate limit and a rejected key |
| `check_plugin.js` | Checks the plugin's manifest and layout: the version is the same in the manifest, the app, the page builder and the changelog; the plugin declares no hooks, local MCP servers or saved settings, so it starts nothing by itself; the page builder is its only script; the README and license are there; every file is of a kind and size the plugin directory accepts, and files other than images stay under its 500 KiB total; the sample prices page holds one table the app can read; and the docs don't write the app page's file name as code, because the directory's validator then reads the page as a shell script |

```bash
cd tests
pip install cvxpy numpy scipy
python make_cases.py            # writes cases.json with 18 reference answers
node check_optimizer.js         # prints the gap for each case and PASS or FAIL
python make_math_cases.py       # writes math_cases.json
node check_math.js              # prints the gap for each check and PASS or FAIL
node check_page.js              # PASS or FAIL
node check_helpers.js           # PASS or FAIL for each helper check
node check_ask.js               # PASS or FAIL for each Ask Claude check
python check_loader.py          # PASS or FAIL for each loader check
python check_mcp_client.py      # PASS or FAIL for each connection check
node check_plugin.js            # PASS or FAIL for each manifest and layout check
```

None of the checks use the network or a real API key. The Node.js scripts read the page itself, so they test the exact code people run.

The cases cover 10 to 20 assets, 120 to 240 months, risk settings from 0.1 to 10, holding limits from 20% to 100%, and cash from 0% to 100% with and without a cash return. A case passes when the objective value differs from CVXPY's by less than 1e-7. The math checks pass when expected returns and scenarios are within 1e-11 of the Python answers, a mix's objective value within 1e-7, and an outcome range within 1e-9 of its size; most agree to 13 digits or more. A steadier mix passes when every half's best mix is within 1e-7 of Python's and the average within 1e-6; halves where two mixes are equally good, so that two solvers may differ, are counted and allowed for.
