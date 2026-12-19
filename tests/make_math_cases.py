"""Reference answers for the parts of Portfolio Lab's math that sit around the optimizer, worked out here in
Python from their description, for check_math.js to compare with the app's own JavaScript:

  expected returns   each ticker's past average blended with a long-run estimate that uses no past average:
                     cash now + SHARPE a year x the part of the ticker's swings shared with the equal-weight basket.
                     Share kept on the past: TAU^2 / (TAU^2 + yearly variance / years of history) when set
                     automatically, or 1 - doubt when set by hand.
  scenarios          the real months, or NVIDIA-style generated ones drawn evenly (every month the same number of
                     times, in mirrored pairs), with every column moved to its expected return
  the mix            the same linear program as make_cases.py, solved here with SciPy's HiGHS
  the outcome range  12-month chunks of the mix's months replayed around its expected return, each replay with its
                     own draw of that return

Needs numpy and scipy (both come with cvxpy). Writes math_cases.json.
"""
import json
import numpy as np
from scipy.optimize import linprog

SHARPE, TAU, BW, ALPHA, M32 = 0.35, 0.04, 0.01, 0.95, 0xFFFFFFFF


def mulberry(a):
    """The app's random number generator (mulberry32), in 32-bit whole-number arithmetic."""
    a &= M32

    def rnd():
        nonlocal a
        a = (a + 0x6D2B79F5) & M32
        t = ((a ^ (a >> 15)) * (a | 1)) & M32
        t = ((t + (((t ^ (t >> 7)) * (t | 61)) & M32)) & M32) ^ t
        return ((t ^ (t >> 14)) & M32) / 4294967296

    return rnd


def gauss(rnd):
    u = 0.0
    while u == 0:
        u = rnd()
    return np.sqrt(-2 * np.log(u)) * np.cos(2 * np.pi * rnd())


def keep_of(doubt, monthly_variance, months):
    if doubt == "auto":
        return TAU**2 / (TAU**2 + monthly_variance * 12 / (months / 12))
    return 1 - min(1.0, max(0.0, float(doubt)))


def expected(R, rc, doubt):
    S, N = R.shape
    past, past_cash, cash_now = R.mean(0), rc.mean(), rc[-min(12, S):].mean()
    excess = R - rc[:, None]
    basket = excess.mean(1)
    shared = np.array([max(0.0, np.cov(excess[:, j], basket, ddof=1)[0, 1] / basket.std(ddof=1)) for j in range(N)])
    prior = cash_now + SHARPE / np.sqrt(12) * shared
    keep = np.array([keep_of(doubt, R[:, j].var(ddof=1), S) for j in range(N)])
    mu_cash = cash_now if doubt == "auto" else past_cash + min(1.0, max(0.0, float(doubt))) * (cash_now - past_cash)
    return {"mu": prior + keep * (past - prior), "muC": mu_cash, "past": past, "pastC": past_cash, "prior": prior, "keep": keep, "rf": cash_now}


def per_month(months):
    return 2 * max(1, int(np.floor(1200 / months + 0.5)))


def generated(R, rc, seed):
    rnd, rows, cash = mulberry(seed), [], []
    for k in range(len(R)):
        logs = np.log1p(R[k])
        for _ in range(per_month(len(R)) // 2):
            noise = np.array([BW * gauss(rnd) for _ in logs])
            rows += [np.expm1(logs + noise), np.expm1(logs - noise)]
            cash += [rc[k], rc[k]]
    return np.array(rows), np.array(cash)


def scenarios(R, rc, seed, kind, doubt):
    e = expected(R, rc, doubt)
    rows, cash = (R, rc) if kind == "hist" else generated(R, rc, seed)
    return rows - rows.mean(0) + e["mu"], cash - cash.mean() + e["muC"]


def cvar(losses):
    s = np.sort(losses)[::-1]
    k = (1 - ALPHA) * len(s)
    f = int(np.floor(k + 1e-9))
    return (s[:f].sum() + ((k - f) * s[f] if k - f > 1e-9 else 0)) / k


def risk_scale(R):
    return max(R[:, j].mean() / cvar(-R[:, j]) for j in range(R.shape[1]))


def best_mix(R, rc, lam, wmax, cmax):
    S, N = R.shape
    L = lam * risk_scale(R)
    cost = np.concatenate([-R.mean(0), [-rc.mean()], [L], np.full(S, L / ((1 - ALPHA) * S))])
    A = np.hstack([-R, -rc[:, None], -np.ones((S, 1)), -np.eye(S)])
    budget = np.concatenate([np.ones(N + 1), np.zeros(1 + S)])[None, :]
    r = linprog(cost, A_ub=A, b_ub=np.zeros(S), A_eq=budget, b_eq=[1],
                bounds=[(0, wmax)] * N + [(0, cmax)] + [(None, None)] + [(0, None)] * S, method="highs")
    assert r.status == 0
    return r.fun, r.x[:N], r.x[N]


def mean_doubt(p, doubt):
    v = p.var(ddof=1)
    return np.sqrt(keep_of(doubt, v, len(p)) * v / len(p))


def replay(r, sd, months, amount, monthly, paths=2000):
    rnd, n = mulberry(20261210), len(r)
    block = min(12, n)
    end, growth, added = np.empty(paths), np.empty(paths), np.empty(paths)
    for p in range(paths):
        shift = sd * gauss(rnd) if sd else 0.0
        w, g, a, left, start = amount, 1.0, 0.0, 0, 0
        for _ in range(months):
            if left == 0:
                start, left = int(np.floor(rnd() * (n - block + 1))), block
            x = r[start + block - left] + shift
            w, g, a, left = w * (1 + x) + monthly, g * (1 + x), a * (1 + x) + 1, left - 1
        end[p], growth[p], added[p] = w, g, a
    s = np.sort(end)
    q = lambda f: s[min(paths - 1, int(np.floor(f * paths)))]
    return {"p10": q(0.1), "p50": q(0.5), "p90": q(0.9), "below": float((end < amount + monthly * months).mean()),
            "G": [growth[0], growth[-1], growth.sum()], "A": [added[0], added[-1], added.sum()]}


def lists(x):
    if isinstance(x, dict):
        return {k: lists(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [lists(v) for v in x]
    return x.tolist() if isinstance(x, np.ndarray) else float(x) if isinstance(x, np.floating) else x


if __name__ == "__main__":
    rng = np.random.default_rng(180)
    S, N = 36, 4
    vol = np.array([0.03, 0.05, 0.09, 0.02])
    common = rng.normal(0.006, 0.035, S)
    R = np.round(common[:, None] * np.array([0.9, 1.1, 1.6, -0.1]) + rng.normal(0, 1, (S, N)) * vol * 0.7 + np.array([0.002, 0.004, 0.012, 0.001]), 6)
    R[[7, 21]] -= np.array([0.07, 0.09, 0.16, -0.01])  # two crash months
    rc = np.round(np.linspace(0.0005, 0.0036, S), 6)
    out = {"R": R, "rc": rc, "expected": {}, "mean_doubt": {}, "per_month": {str(m): per_month(m) for m in (25, 36, 60, 120, 180, 240, 700, 3000)}}
    series = R @ np.array([0.4, 0.3, 0.2, 0.1])
    for d in ("auto", 0, 0.4, 1):
        out["expected"][str(d)] = expected(R, rc, d)
        out["mean_doubt"][str(d)] = mean_doubt(series, d)
    out["series"] = series
    g, gc = generated(R, rc, 5)
    out["generated"] = {"seed": 5, "count": len(g), "rows": [g[0], g[1], g[2], g[-1]], "column_sums": g.sum(0), "cash_sum": gc.sum()}
    out["mixes"] = []
    for kind, doubt, lam, wmax, cmax in [("hist", "auto", 1.0, 0.5, 0.0), ("hist", 0, 0.4, 0.6, 0.0), ("kde", "auto", 1.0, 0.5, 0.3), ("kde", 0.4, 3.0, 0.4, 0.5), ("hist", 1, 0.2, 1.0, 0.0)]:
        Sc, Scc = scenarios(R, rc, 7, kind, doubt)
        obj, w, c = best_mix(Sc, Scc, lam, wmax, cmax)
        out["mixes"].append({"scenarios": kind, "doubt": doubt, "lam": lam, "wmax": wmax, "cmax": cmax, "count": len(Sc), "first_row": Sc[0], "last_row": Sc[-1],
                             "cash_first": Scc[0], "scale": risk_scale(Sc), "objective": obj, "weights": w, "cash": c})
    e = expected(R, rc, "auto")
    center = e["mu"] @ np.array([0.4, 0.3, 0.2, 0.1])
    ahead = series - series.mean() + center
    out["replays"] = [{"r": ahead, "sd": mean_doubt(series, "auto"), "months": 30, "amount": 1000, "monthly": 50},
                      {"r": series, "sd": 0, "months": 24, "amount": 500, "monthly": 0},
                      {"r": ahead[:9], "sd": mean_doubt(series, 0), "months": 20, "amount": 0, "monthly": 100}]
    for x in out["replays"]:
        x["answer"] = replay(x["r"], x["sd"], x["months"], x["amount"], x["monthly"])
    json.dump(lists(out), open("math_cases.json", "w"))
    print("wrote math_cases.json:", len(out["expected"]), "sets of expected returns,", len(out["mixes"]), "mixes,", len(out["replays"]), "outcome ranges")
