"""Price preparation. Only the synthetic series belongs in public/."""

from pathlib import Path
import json
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
TICKERS = "AAPL NVDA JPM XOM WMT MSFT GOOGL AMZN META TSLA AMD AVGO COST UNH V MA BAC KO GLD QQQ SPY".split()


def collect(symbols, start, end):
    import yfinance as yf

    yf.set_tz_cache_location(str(ROOT / "local" / "cache"))
    prices = yf.download(
        symbols,
        start=start,
        end=end,
        auto_adjust=True,
        progress=False,
        multi_level_index=True,
    )["Close"].reindex(columns=symbols)
    return prepare(prices, "Yahoo Finance via yfinance")


def prepare(prices, source):
    if prices.index.has_duplicates or prices.columns.has_duplicates:
        raise ValueError("Duplicate observations")
    clean = prices.sort_index().dropna()
    if (
        len(clean) < 31
        or (clean <= 0).any().any()
        or not np.isfinite(clean.values).all()
    ):
        raise ValueError("Need 31 aligned positive prices")
    r = np.log(clean).diff().iloc[1:]
    return dict(
        source=source,
        calibrated=pd.Timestamp.now(tz="UTC").date().isoformat(),
        dropped=len(prices) - len(clean),
        dates=clean.index.strftime("%Y-%m-%d").tolist(),
        symbols=list(clean.columns),
        prices=clean.values.tolist(),
        mean=r.mean().tolist(),
        volatility=(r.std() * np.sqrt(252)).tolist(),
        covariance=r.cov().values.tolist(),
        correlation=r.corr()
        .astype(object)
        .where(r.corr().notna(), None)
        .values.tolist(),
    )


def export_local(dataset):
    folder = ROOT / "local"
    folder.mkdir(exist_ok=True)
    (folder / "prices.private.json").write_text(json.dumps(dataset, allow_nan=False))


def demo():
    rng = np.random.default_rng(27)
    n = 1260
    market = rng.standard_normal((n, 1))
    noise = rng.standard_normal((n, len(TICKERS)))
    loading = np.array(
        [
            0.68,
            0.62,
            0.61,
            0.40,
            0.43,
            0.74,
            0.70,
            0.68,
            0.63,
            0.52,
            0.65,
            0.61,
            0.46,
            0.34,
            0.65,
            0.64,
            0.68,
            0.33,
            0.04,
            0.92,
            0.98,
        ]
    )
    shocks = market * loading + noise * np.sqrt(1 - loading**2)
    vol = (
        np.array(
            [
                25,
                41,
                23,
                26,
                18,
                23,
                27,
                32,
                34,
                52,
                44,
                38,
                21,
                27,
                22,
                23,
                28,
                15,
                16,
                21,
                16,
            ]
        )
        / 100
    )
    returns = (shocks - shocks.mean(0)) * vol / np.sqrt(252) + np.array(
        [9, 16, 8, 6, 7, 10, 9, 10, 12, 11, 12, 11, 8, 7, 8, 8, 7, 5, 4, 10, 7]
    ) / 25200
    prices = 100 * np.exp(np.vstack([np.zeros(len(vol)), returns.cumsum(0)]))
    table = pd.DataFrame(
        prices.round(5),
        columns=TICKERS,
        index=pd.bdate_range(end="2025-12-31", periods=n + 1),
    )
    data = prepare(table, "Synthetic factor model • seed 27")
    data["calibrated"] = data["dates"][-1]
    (ROOT / "public" / "demo.json").write_text(json.dumps(data, allow_nan=False))


if __name__ == "__main__":
    demo()
