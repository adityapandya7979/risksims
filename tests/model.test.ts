import { it, expect } from "vitest";
import {
  simulate,
  allocation,
  defaults,
  factor,
  metrics,
  validateData,
} from "../lib/model";
import f from "./fixture.json";
const dataset = {
  source: "test",
  symbols: ["A", "B"],
  dates: Array.from(
    { length: 31 },
    (_, i) => "2025-01-" + String(i + 1).padStart(2, "0"),
  ),
  prices: Array.from({ length: 31 }, (_, i) =>
    f.multipliers.map((x) => 100 * x ** i),
  ),
};
const c = {
  ...defaults,
  weights: { A: 40, B: 60 },
  capital: 100,
  days: 21,
  n: 1000,
};
it("checks weights and missing values", () => {
  for (const a of [
    [-1, 101],
    [0, 90],
    [NaN, 0],
  ])
    expect(() => allocation({ A: a[0], B: a[1] }, dataset.symbols)).toThrow();
  expect(() =>
    validateData({ ...dataset, prices: dataset.prices.map(() => [100]) }),
  ).toThrow();
  expect(() => simulate(dataset, { ...c, n: 1 })).toThrow();
});
it("matches tail and percentile fixture", () => {
  const stats = metrics(f.end, f.dd, 100);
  for (const [k, v] of Object.entries(f.stats))
    expect(stats[k]).toBeCloseTo(v, 9);
});
it("factors correlated shocks and rejects bad covariance", () => {
  expect(
    factor([
      [4, 2],
      [2, 5],
    ]),
  ).toEqual([
    [2, 0],
    [1, 2],
  ]);
  for (const a of [
    [
      [1, 2],
      [2, 1],
    ],
    [
      [1, 0],
      [1, 1],
    ],
    [
      [0, 1],
      [1, 1],
    ],
  ])
    expect(() => factor(a)).toThrow();
});
it("compounds initial holdings without rebalancing", () => {
  const r = simulate(dataset, { ...c, method: "Bootstrap" });
  expect(r.stats.expected).toBeCloseTo(f.expected, 8);
  expect(r.stats.medianDD).toBeCloseTo(1 - f.expected / 100, 8);
});
it("handles constant prices", () => {
  const r = simulate(
    { ...dataset, prices: dataset.prices.map(() => [1, 1]) },
    c,
  );
  expect(r.stats.volatility).toBe(0);
  expect(r.stats.var99).toBe(0);
});
it("samples complete rows and repeats seeds", () => {
  const d = {
    ...dataset,
    prices: dataset.prices.map((_, i) => [100 + i * i, 100 + i * i]),
  };
  const run = () =>
    simulate(d, { ...c, method: "Bootstrap", alternative: { A: 100 } });
  const r = run();
  expect(r.end).toEqual(run().end);
  expect(r.other[49]).toBeCloseTo(r.end[49], 10);
  expect(r.end).not.toEqual(
    simulate(d, { ...c, method: "Bootstrap", seed: 9 }).end,
  );
  expect(r.fan[21][3]).toBe(r.stats.median);
});
it("reproduces Gaussian paths and responds to capital", () => {
  const d = {
    ...dataset,
    prices: dataset.prices.map((_, i) => [100 + i * i, 100 + i]),
  };
  const a = simulate(d, c);
  expect(a.end).toEqual(simulate(d, c).end);
  expect(simulate(d, { ...c, capital: 200 }).stats.expected).toBeCloseTo(
    2 * a.stats.expected,
  );
});
it("preserves zero-drift constant shocks and rejects overflow", () => {
  const d = { ...dataset, prices: dataset.prices.map((_, i) => [2 ** i, 1]) };
  const r = simulate(d, { ...c, zero: true });
  expect(r.stats.loss0).toBe(0);
  expect(r.stats.volatility).toBe(0);
  expect(() =>
    simulate(
      { ...d, prices: d.prices.map((_, i) => [10 ** (i * 10), 1]) },
      { ...c, days: 504 },
    ),
  ).toThrow(/overflow/);
});
it("estimates correlated Gaussian shocks on the first day", () => {
  const d = {
    ...dataset,
    prices: dataset.prices.map((_, i) => [
      Math.exp(0.03 * Math.sin(i)),
      Math.exp(0.02 * Math.sin(i) + 0.01 * Math.cos(i)),
    ]),
  };
  const a = simulate(d, { ...c, weights: { A: 100, B: 0 } });
  const b = simulate(d, { ...c, weights: { A: 0, B: 100 } });
  const logs = (paths: number[][]) =>
    paths.map((row) => Math.log(row[1] / 100));
  const x = logs(a.paths),
    y = logs(b.paths);
  const center = (v: number[]) =>
    v.map((t) => t - v.reduce((i, j) => i + j) / v.length);
  const dot = (u: number[], v: number[]) =>
    center(u).reduce((s, t, i) => s + t * center(v)[i], 0);
  expect(
    Math.abs(dot(x, y) / Math.sqrt(dot(x, x) * dot(y, y)) - a.corr[0][1]),
  ).toBeLessThan(0.1);
});
