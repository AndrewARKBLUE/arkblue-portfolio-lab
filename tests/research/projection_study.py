"""The study behind Portfolio Lab's expected returns, outcome range and steadier mix (see docs/research.md).

It replays history. Every 12 months it picks a mix from the 120 months before (30% cap, no cash), three ways:
  past      each ticker is expected to keep earning its past average (Portfolio Lab before 1.8, and NVIDIA's example)
  blended   each past average is blended with a long-run estimate (Portfolio Lab 1.8, doubt set automatically)
  steadier  blended, and averaged over 100 ways of splitting the months in half (Portfolio Lab 1.9)
Then it looks at the months that followed, which no method saw: how each mix did over the next 12 months, where the
next 1 to 20 years landed in the outcome range it would have shown, whether the bad-month loss shown held over the
next 5 years, and how far each weight moved a year later.

It needs monthly returns you supply; none are stored in this repository. For the published numbers:
  python projection_study.py --returns 30_Industry_Portfolios.CSV --cash F-F_Research_Data_Factors.CSV
with both files from Kenneth French's data library (value-weighted monthly returns, in percent). To run it on prices:
  python projection_study.py --prices prices.csv --cash F-F_Research_Data_Factors.CSV
where prices.csv has a date column and one column of adjusted prices per ticker (daily or monthly).
The math is imported from ../make_math_cases.py, the same Python that check_math.js holds the app to.
Needs numpy, scipy and pandas. The steadier mix takes about an hour for the industry data on one processor;
--jobs 4 shares the lists between 4, and --no-steadier skips it.
"""
import argparse
import os
import re
import sys
from multiprocessing import Pool

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from make_math_cases import best_mix, cvar, expected, keep_of, mix_change, picked, steady_mix  # noqa: E402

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
    landed, chosen = [], []
    for u in range(lists):
        cols = np.sort(rng.choice(n_all, 10, replace=False)) if n_all > 10 else np.arange(n_all)
        chosen.append(cols)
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
    return held, landed, rc[WINDOW:WINDOW + len(held["equal"][0])], chosen


def steadier(job):
    """One list of tickers: the 1.9 mix next to the 1.8 mix at every pick. It has its own random draws, so the
    numbers of study() stay as they were before this part was added."""
    X, rc, u, seed = job
    T, n = X.shape
    rng = np.random.default_rng([seed, 19, u])
    kinds = [f"{m} {d}" for m in ("blended", "steadier") for d in DIALS]
    run, mixes, landed, risk, firm = {k: [] for k in kinds}, {k: [] for k in kinds}, [], [], []
    before = None
    for t in range(WINDOW, T, 12):
        Rw, rcw = X[t - WINDOW:t], rc[t - WINDOW:t]
        e = expected(Rw, rcw, "auto")
        for d in DIALS:
            mixes[f"blended {d}"].append(best_mix(shifted(Rw, e["mu"]), np.zeros(WINDOW), dial_to_risk(d), CAP, 0.0)[1])
            w, _, parts = steady_mix(Rw, rcw, dial_to_risk(d), CAP, 0.0, "auto")
            mixes[f"steadier {d}"].append(w)
            if d == 50:
                if before is not None:  # for every ticker: how often it was picked a year ago, its weight then and now
                    firm += list(zip(before[0], before[1], w))
                before = (picked(parts)[:n], w)
        for k in kinds:
            run[k].append(X[t:t + 12] @ mixes[k][-1])
        for name in ("blended 50", "steadier 50"):
            w = mixes[name][-1]
            p = Rw @ w
            if t + 60 <= T:
                risk.append((name, cvar(-p), cvar(-(X[t:t + 60] @ w))))
            if name == "steadier 50":
                var = p.var(ddof=1)
                sd = np.sqrt(keep_of("auto", var, WINDOW) * var / WINDOW)
                for h in HORIZONS:
                    if t + h <= T:
                        g, real = replays(p, h, e["mu"] @ w, sd, rng), np.prod(1 + X[t:t + h] @ w)
                        landed.append(("1.9", h, (g <= real).mean(), np.log(np.median(g) / real) / (h / 12)))
    change = {k: np.mean([mix_change(a, 0, b, 0) for a, b in zip(v, v[1:])]) for k, v in mixes.items()}
    count = {k: np.mean([(w > 0.004).sum() for w in v]) for k, v in mixes.items()}
    return {k: np.concatenate(v) for k, v in run.items()}, change, count, landed, risk, firm


def sharpe_of(cash):
    def sharpe(r):
        x = r - cash
        return x.mean() / x.std(ddof=1) * 12 ** 0.5

    return sharpe


def report(held, landed, cash, label):
    sharpe = sharpe_of(cash)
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
    for name in ("before 1.8", "1.8", "1.8, equal split", "1.9"):
        for h in HORIZONS:
            rows = [x for x in landed if x[0] == name and x[1] == h]
            if rows:
                pit, err = np.array([x[2] for x in rows]), np.array([x[3] for x in rows])
                print(f"   {name:18}{h // 12:6}{len(rows):7}{(pit < 0.1).mean() * 100:17.0f}%{(pit < 0.5).mean() * 100:17.0f}%{(pit > 0.9).mean() * 100:18.0f}%{np.median(err) * 100:+24.1f}%")


def report_steadier(out, cash):
    sharpe, lists = sharpe_of(cash), len(out)
    print("\n3. The steadier mix (1.9) next to the blended mix (1.8), over the next 12 months, averaged over the lists")
    print(f"   {'mix':22}{'return a year':>14}{'bad-month loss':>16}{'Sharpe ratio':>14}{'tickers held':>14}{'mix changed a year':>20}")
    for d in DIALS:
        for m in ("blended", "steadier"):
            k = f"{m} {d}"
            runs = [o[0][k] for o in out]
            print(f"   {k:22}{np.mean([r.mean() * 12 for r in runs]) * 100:13.1f}%{np.mean([cvar(-r) for r in runs]) * 100:15.1f}%{np.mean([sharpe(r) for r in runs]):14.3f}"
                  f"{np.mean([o[2][k] for o in out]):14.1f}{np.mean([o[1][k] for o in out]) * 100:19.0f}%")
    for d in DIALS:
        diff = np.array([sharpe(o[0][f"steadier {d}"]) - sharpe(o[0][f"blended {d}"]) for o in out])
        loss = np.array([cvar(-o[0][f"steadier {d}"]) - cvar(-o[0][f"blended {d}"]) for o in out])
        print(f"   dial {d}: steadier beat blended on Sharpe ratio in {int((diff > 0).sum())} of {lists} lists, by {diff.mean():+.3f} on average"
              f" (give or take {diff.std(ddof=1) / lists ** 0.5 if lists > 1 else 0:.3f}); its bad-month loss was smaller in {int((loss < 0).sum())} of {lists}")
    print("\n4. The bad-month loss shown for a mix, against the same mix over the next 5 years")
    print(f"   {'mix':22}{'cases':>7}{'shown':>10}{'next 5 years':>14}{'worse than shown':>18}{'typical gap':>13}")
    for name in ("blended 50", "steadier 50"):
        rows = np.array([(x[1], x[2]) for o in out for x in o[4] if x[0] == name])
        if len(rows):
            print(f"   {name:22}{len(rows):7}{rows[:, 0].mean() * 100:9.1f}%{rows[:, 1].mean() * 100:13.1f}%{(rows[:, 1] > rows[:, 0]).mean() * 100:17.0f}%{np.median(rows[:, 1] / rows[:, 0] - 1) * 100:+12.0f}%")
    rows = np.array([x for o in out for x in o[5]])
    if len(rows):
        moved = np.abs(rows[:, 2] - rows[:, 1])
        print(f"\n5. One year on, steadier mix, dial 50 ({len(rows)} weights): a weight moved by {np.median(moved) * 100:.1f} points in the middle case,"
              f" and by less than {np.percentile(moved, 90) * 100:.1f} points 9 times in 10")
        print(f"   {'picked in':22}{'weights':>9}{'average weight':>16}{'moved, middle case':>20}{'as a share of the weight':>26}")
        for low, high, name in ((0, 0.25, "under 1 in 4 halves"), (0.25, 0.5, "1 to 2 in 4"), (0.5, 0.75, "2 to 3 in 4"), (0.75, 1.01, "3 in 4 or more")):
            g = rows[(rows[:, 0] >= low) & (rows[:, 0] < high) & (rows[:, 1] > 0.01)]
            if len(g):
                step = np.abs(g[:, 2] - g[:, 1])
                print(f"   {name:22}{len(g):9}{g[:, 1].mean() * 100:15.1f}%{np.median(step) * 100:16.1f} pts{np.median(step / g[:, 1]) * 100:25.0f}%")
            else:
                print(f"   {name:22}{0:9}")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--returns", help="monthly returns in percent, in Kenneth French's CSV layout")
    ap.add_argument("--prices", help="adjusted prices, daily or monthly, one column per ticker")
    ap.add_argument("--cash", required=True, help="a Kenneth French factors CSV; its RF column is the cash return of each month")
    ap.add_argument("--lists", type=int, default=30, help="how many random lists of 10 tickers to try (default 30)")
    ap.add_argument("--seed", type=int, default=180)
    ap.add_argument("--jobs", type=int, default=1, help="processors to share the steadier-mix part between (default 1)")
    ap.add_argument("--no-steadier", action="store_true", help="skip the steadier mix, which takes most of the time")
    a = ap.parse_args()
    if bool(a.returns) == bool(a.prices):
        sys.exit("Give either --returns or --prices.")
    table = french_table(a.returns) if a.returns else monthly_from_prices(a.prices)
    rf = french_table(a.cash)["RF"]
    table = table.dropna(axis=1).loc[[m for m in table.index if m in rf.index]]
    if len(table) < WINDOW + 24 or table.shape[1] < 2:
        sys.exit("Not enough months or tickers with a cash rate: the study needs at least 12 years and 2 tickers.")
    R, rc = table.to_numpy(), rf.loc[table.index].to_numpy()
    held, landed, cash, chosen = study(R, rc, a.lists if table.shape[1] > 10 else 1, a.seed)
    out = []
    if not a.no_steadier:
        jobs = [(R[:, cols], rc, u, a.seed) for u, cols in enumerate(chosen)]
        if a.jobs > 1:
            with Pool(a.jobs) as pool:
                out = pool.map(steadier, jobs, chunksize=1)
        else:
            out = [steadier(j) for j in jobs]
        landed += [x for o in out for x in o[3]]
    report(held, landed, cash, f"{table.shape[1]} tickers, {table.index[0]} to {table.index[-1]}")
    if out:
        report_steadier(out, cash)
