import numpy as np
from scipy.stats import norm


def factor(cov):
    a = np.asarray(cov, float)
    if (
        a.ndim != 2
        or a.shape[0] != a.shape[1]
        or not np.isfinite(a).all()
        or not np.allclose(a, a.T)
        or (a.diagonal() < 0).any()
    ):
        raise ValueError("Invalid covariance")
    active = a.diagonal() > 0
    if np.any(a[~active]):
        raise ValueError("Invalid constant asset")
    L = np.zeros_like(a)
    idx = np.ix_(active, active)
    L[idx] = np.linalg.cholesky(a[idx])
    return L


def account(paths, w, capital):
    relative = np.exp(paths.cumsum(axis=1))
    values = capital * ((relative * w).sum(axis=2) / w.sum())
    if not np.isfinite(values).all() or (values <= 0).any():
        raise OverflowError()
    return np.column_stack((np.full(len(paths), capital), values))


def simulate(
    r, w, method="Gaussian", days=252, n=10000, seed=42, capital=10000, zero=False
):
    r = np.asarray(r, float)
    w = np.asarray(w, float)
    if (
        r.ndim != 2
        or len(r) < 30
        or not np.isfinite(r).all()
        or w.shape != (r.shape[1],)
        or (w < 0).any()
        or not np.isclose(w.sum(), 1, rtol=0, atol=1e-9)
    ):
        raise ValueError("Returns or weights")
    if (
        method not in ("Gaussian", "Bootstrap")
        or not all(isinstance(x, (int, np.integer)) for x in (days, n, seed))
        or not 0 <= seed <= 4294967295
        or not 1 <= days <= 504
        or not 1 <= n <= 50000
        or not 0 < capital <= 1e12
    ):
        raise ValueError("Parameters")
    rng = np.random.default_rng(seed)
    mu = r.mean(0)
    constant = np.ptp(r, axis=0) == 0
    mu[constant] = r[0, constant]
    if method == "Gaussian":
        L = factor((r - mu).T @ (r - mu) / (len(r) - 1))
    out = np.empty((n, days + 1))
    for i in range(0, n, 256):
        shape = (min(n - i, 256), days)
        if method == "Gaussian":
            paths = rng.standard_normal((*shape, len(w))) @ L.T + mu
        else:
            paths = r[rng.integers(len(r), size=shape)]
        out[i : i + 256] = account(paths - mu if zero else paths, w, capital)
    return out


def metrics(v):
    x = v[:, -1]
    start = v[0, 0]
    loss = start - x
    dd = (1 - v / np.maximum.accumulate(v, axis=1)).max(1)
    result = dict(
        expected=x.mean(),
        median=np.median(x),
        expectedReturn=x.mean() / start - 1,
        medianReturn=np.median(x) / start - 1,
        volatility=np.diff(np.log(v), axis=1).std(ddof=1) * np.sqrt(252),
        medianDD=np.median(dd),
        dd95=np.quantile(dd, 0.95),
    )
    for p in [95, 99]:
        q = np.quantile(loss, p / 100)
        result[f"var{p}"] = q
        result[f"cvar{p}"] = loss[loss >= q].mean()
    for p in [1, 5, 25, 50, 75, 95, 99]:
        result[f"p{p}"] = np.quantile(x, p / 100)
    for p in [0, 10, 20, 30]:
        result[f"loss{p}"] = (loss > start * p / 100).mean()
    return result


def backtest(r, w, window=252):
    """One-day forecasts, restoring target weights at each forecast origin."""
    if len(r) <= window:
        raise ValueError("No test days")
    portfolio = np.expm1(r) @ w
    sample = np.lib.stride_tricks.sliding_window_view(portfolio, window)[:-1]
    return {
        p: dict(
            expected=1 - p,
            observed=np.mean(
                portfolio[window:]
                < sample.mean(1) + norm.ppf(1 - p) * sample.std(1, ddof=1)
            ),
            days=len(sample),
        )
        for p in [0.95, 0.99]
    }
