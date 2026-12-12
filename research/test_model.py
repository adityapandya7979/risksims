import json
from pathlib import Path
import pytest
import numpy as np
import pandas as pd
from prices import prepare
from model import simulate, metrics, factor, backtest

f = json.loads((Path(__file__).parents[1] / "tests" / "fixture.json").read_text())


def test_fixture():
    paths = simulate(
        np.tile(np.log(f["multipliers"]), (30, 1)),
        f["weights"],
        "Bootstrap",
        21,
        100,
        capital=100,
    )
    assert np.allclose(paths[:, -1], f["expected"])
    assert metrics(paths)["medianDD"] == pytest.approx(1 - f["expected"] / 100)
    values = np.column_stack((np.full(5, 100), 100 * (1 - np.array(f["dd"])), f["end"]))
    for k, v in f["stats"].items():
        assert metrics(values)[k] == pytest.approx(v)


def test_prices():
    p = pd.DataFrame({"A": np.arange(1.0, 35)}, index=pd.date_range("2020", periods=34))
    p.iloc[1] = np.nan
    assert prepare(p, "test")["dropped"] == 1
    with pytest.raises(ValueError):
        prepare(p.iloc[:31], "test")


def test_random():
    r = np.random.default_rng(42).normal(size=(300, 2)) * 0.01
    for method in ["Gaussian", "Bootstrap"]:

        def run():
            return simulate(r, [0.5, 0.5], method, 21, 100)

        assert np.array_equal(run(), run())
    assert backtest(r, [0.5, 0.5])[0.95]["days"] == 48
    with pytest.raises(ValueError):
        simulate(r, [-1, 2])
    with pytest.raises(ValueError):
        factor([[1, 2], [2, 1]])
    assert np.allclose(factor([[4, 2], [2, 5]]), [[2, 0], [1, 2]])
    assert np.all(simulate(r * 0, [0.5, 0.5], days=21, n=10) == 10000)
