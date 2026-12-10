"""Reference answers for Portfolio Lab's optimizer, computed with CVXPY and the HiGHS solver.

Same model as NVIDIA's Quantitative Portfolio Optimization example (cvar_optimizer.py), with cash
that earns a per-scenario return rc (the app uses 3-month Treasury bill rates):

  minimize   lam * scale * (t + 1/(1-a) * mean(u)) - (mu . w + mean(rc) * c)
  subject to u_s + t + R_s . w + rc_s * c >= 0,  u >= 0
             sum(w) + c = 1,  0 <= w <= wmax,  0 <= c <= cmax

scale = max over single assets of (mean return / CVaR), NVIDIA's risk-aversion scaling.
Writes cases.json for check_optimizer.js.
"""
import json
import numpy as np
import cvxpy as cp

ALPHA = 0.95


def cvar(losses):
    t = cp.Variable()
    u = cp.Variable(len(losses), nonneg=True)
    prob = cp.Problem(cp.Minimize(t + cp.sum(u) / len(losses) / (1 - ALPHA)), [u >= losses - t])
    prob.solve(solver="HIGHS")
    return prob.value


def make(seed, n_assets, n_scen, with_cash):
    rng = np.random.default_rng(seed)
    vol = rng.uniform(0.02, 0.09, n_assets)
    cov = np.outer(vol, vol) * (0.35 + 0.65 * np.eye(n_assets))
    R = rng.multivariate_normal(rng.uniform(-0.002, 0.018, n_assets), cov, n_scen)
    R[rng.choice(n_scen, 6, replace=False)] -= rng.uniform(0.05, 0.15, (6, 1))  # a few crash months
    rc = rng.uniform(0.0, 0.004, n_scen) if with_cash else np.zeros(n_scen)
    mu = R.mean(0)
    scale = max(mu[j] / c for j in range(n_assets) if (c := cvar(-R[:, j])) > 1e-12)
    cases = []
    for lam, wmax, cmax in [(0.1, 0.2, 0.0), (0.5, 1.0, 0.0), (1, 0.3, 0.0), (2, 0.25, 0.2), (4, 0.3, 1.0), (10, 0.2, 1.0)]:
        w = cp.Variable(n_assets)
        c = cp.Variable()
        u = cp.Variable(n_scen, nonneg=True)
        t = cp.Variable()
        risk = t + cp.sum(u) / n_scen / (1 - ALPHA)
        prob = cp.Problem(
            cp.Minimize(lam * scale * risk - (mu @ w + rc.mean() * c)),
            [u + t + R @ w + rc * c >= 0, cp.sum(w) + c == 1, w >= 0, w <= wmax, c >= 0, c <= cmax],
        )
        prob.solve(solver="HIGHS")
        cases.append({"lam": lam, "wmax": wmax, "cmax": cmax, "objective": prob.value,
                      "weights": [float(x) for x in w.value], "cash": float(c.value)})
    return {"R": R.tolist(), "rc": rc.tolist(), "scale": scale, "cases": cases}


if __name__ == "__main__":
    data = [make(7, 12, 180, False), make(3, 10, 120, True), make(11, 20, 240, True)]
    json.dump(data, open("cases.json", "w"))
    print("wrote cases.json:", sum(len(d["cases"]) for d in data), "cases")
