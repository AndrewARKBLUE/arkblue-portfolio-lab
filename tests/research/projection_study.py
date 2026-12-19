"""The study behind Portfolio Lab's expected returns and outcome range (see docs/research.md).

It replays history. Every 12 months it picks a mix from the 120 months before (30% cap, no cash), two ways:
  past      each ticker is expected to keep earning its past average (Portfolio Lab before 1.8, and NVIDIA's example)
  blended   each past average is blended with a long-run estimate (Portfolio Lab 1.8, doubt set automatically)
Then it asks two questions of the months that followed, which neither method saw:
  1. How did each mix do over the next 12 months?
  2. Where did the next 1 to 20 years land inside the outcome range each method would have shown?

It needs monthly returns you supply; none are stored in this repository. For the published numbers:
  python projection_study.py --returns 30_Industry_Portfolios.CSV --cash F-F_Research_Data_Factors.CSV
with both files from Kenneth French's data library (value-weighted monthly returns, in percent). To run it on prices:
  python projection_study.py --prices prices.csv --cash F-F_Research_Data_Factors.CSV
where prices.csv has a date column and one column of adjusted prices per ticker (daily or monthly).
The math is imported from ../make_math_cases.py, the same Python that check_math.js holds the app to.
Needs numpy, scipy and pandas. Takes a few minutes.
"""
import argparse
import os
import re
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from make_math_cases import best_mix, cvar, expected, keep_of  # noqa: E402

WINDOW, CAP, DIALS, HORIZONS, PATHS = 120, 0.30, (25, 50, 75), (12, 36, 60, 120, 240), 1000


def french_table(path):
    """The first monthly table of a Kenneth French CSV: rows that start with a year and month, like 192607."""
    names, rows = None, []
    for line in open(path, encoding="latin-1"):
        cells = [c.strip() for c in line.rstrip("\n").split(",")]
        if re.fullmatch(r"\d{6}", cells[0]) and names:
            rows.append([int(cells[0])] + [float(c) for c in cells[1:len(names) + 1]])
        elif rows:
            break
        elif len(cells) > 1 and cells[0] == "" and all(cells[1:]):
            names = cells[1:]
    t = pd.DataFrame(rows, columns=["month"] + names).set_index("month")
    return t.where(t > -99) / 100


def monthly_from_prices(path):
    p = pd.read_csv(path, index_col=0, parse_dates=True).sort_index()
    r = p.groupby([p.index.year, p.index.month]).last().pct_change().iloc[1:]
    r.index = [y * 100 + m for y, m in r.index]
    return r


def dial_to_risk(dial):
    return 0.05 * 400 ** (dial / 100)


def shifted(R, target):
    return R - R.mean(0) + target


def replays(series, months, center, sd, rng):
    """Growth of $1: 12-month chunks of the series, moved to `center`, each replay with its own draw of the average."""
    starts = rng.integers(0, len(series) - 11, (PATHS, -(-months // 12)))
    idx = (starts[:, :, None] + np.arange(12)).reshape(PATHS, -1)[:, :months]
    return np.prod(1 + (series - series.mean())[idx] + center + rng.standard_normal((PATHS, 1)) * sd, 1)


def study(R, rc, lists, seed):
    T, n_all = R.shape
    rng = np.random.default_rng(seed)
    held = {k: [] for k in ["equal"] + [f"{m} {d}" for m in ("past", "blended") for d in DIALS]}
    landed = []
    for u in range(lists):
        cols = np.sort(rng.choice(n_all, 10, replace=False)) if n_all > 10 else np.arange(n_all)
        X, n = R[:, cols], len(cols)
        run = {k: [] for k in held}
        for t in range(WINDOW, T, 12):
            Rw, rcw = X[t - WINDOW:t], rc[t - WINDOW:t]
            e = expected(Rw, rcw, "auto")
            zero = np.zeros(WINDOW)
            mix = {"equal": np.ones(n) / n}
            for d in DIALS:
                mix[f"past {d}"] = best_mix(Rw, zero, dial_to_risk(d), CAP, 0.0)[1]
                mix[f"blended {d}"] = best_mix(shifted(Rw, e["mu"]), zero, dial_to_risk(d), CAP, 0.0)[1]
            for k, w in mix.items():
                run[k].append(X[t:t + 12] @ w)
            for name, w, doubt in (("before 1.8", mix["past 50"], 0), ("1.8", mix["blended 50"], "auto"), ("1.8, equal split", mix["equal"], "auto")):
                p = Rw @ w
                var = p.var(ddof=1)
                center = p.mean() if doubt == 0 else e["mu"] @ w
                sd = 0.0 if doubt == 0 else np.sqrt(keep_of("auto", var, WINDOW) * var / WINDOW)
                for h in HORIZONS:
                    if t + h <= T:
                        g, real = replays(p, h, center, sd, rng), np.prod(1 + X[t:t + h] @ w)
                        landed.append((name, h, (g <= real).mean(), np.log(np.median(g) / real) / (h / 12)))
        for k in held:
            held[k].append(np.concatenate(run[k]))
    return held, landed, rc[WINDOW:WINDOW + len(held["equal"][0])]


def report(held, landed, cash, label):
    def sharpe(r):
        x = r - cash
        return x.mean() / x.std(ddof=1) * 12 ** 0.5

    lists, months = len(held["equal"]), len(cash)
    print(f"\n{label}: {lists} list(s) of tickers, {months} months that no mix had seen\n")
    print("1. The next 12 months, averaged over the lists")
    print(f"   {'mix':22}{'return a year':>14}{'bad-month loss':>16}{'Sharpe ratio':>14}")
    for k, runs in held.items():
        print(f"   {k:22}{np.mean([r.mean() * 12 for r in runs]) * 100:13.1f}%{np.mean([cvar(-r) for r in runs]) * 100:15.1f}%{np.mean([sharpe(r) for r in runs]):14.3f}")
    for d in DIALS:
        diff = np.array([sharpe(b) - sharpe(a) for a, b in zip(held[f"past {d}"], held[f"blended {d}"])])
        print(f"   dial {d}: blended beat past on Sharpe ratio in {int((diff > 0).sum())} of {lists} lists, by {diff.mean():+.3f} on average")
    print("\n2. Where the real outcome landed in each outcome range (a good range: 10%, 50%, 10%)")
    print(f"   {'range from':18}{'years':>6}{'cases':>7}{'below rough case':>18}{'below the middle':>18}{'above strong case':>19}{'middle too high, a year':>25}")
    for name in ("before 1.8", "1.8", "1.8, equal split"):
        for h in HORIZONS:
            rows = [x for x in landed if x[0] == name and x[1] == h]
            if rows:
                pit, err = np.array([x[2] for x in rows]), np.array([x[3] for x in rows])
                print(f"   {name:18}{h // 12:6}{len(rows):7}{(pit < 0.1).mean() * 100:17.0f}%{(pit < 0.5).mean() * 100:17.0f}%{(pit > 0.9).mean() * 100:18.0f}%{np.median(err) * 100:+24.1f}%")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--returns", help="monthly returns in percent, in Kenneth French's CSV layout")
    ap.add_argument("--prices", help="adjusted prices, daily or monthly, one column per ticker")
    ap.add_argument("--cash", required=True, help="a Kenneth French factors CSV; its RF column is the cash return of each month")
    ap.add_argument("--lists", type=int, default=30, help="how many random lists of 10 tickers to try (default 30)")
    ap.add_argument("--seed", type=int, default=180)
    a = ap.parse_args()
    if bool(a.returns) == bool(a.prices):
        sys.exit("Give either --returns or --prices.")
    table = french_table(a.returns) if a.returns else monthly_from_prices(a.prices)
    rf = french_table(a.cash)["RF"]
    table = table.dropna(axis=1).loc[[m for m in table.index if m in rf.index]]
    if len(table) < WINDOW + 24 or table.shape[1] < 2:
        sys.exit("Not enough months or tickers with a cash rate: the study needs at least 12 years and 2 tickers.")
    held, landed, cash = study(table.to_numpy(), rf.loc[table.index].to_numpy(), a.lists if table.shape[1] > 10 else 1, a.seed)
    report(held, landed, cash, f"{table.shape[1]} tickers, {table.index[0]} to {table.index[-1]}")
