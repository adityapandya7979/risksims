export type Prices = {
  symbols: string[];
  dates: string[];
  prices: number[][];
  source: string;
};
export type Config = {
  weights: Record<string, number>;
  alternative?: Record<string, number>;
  capital: number;
  n: number;
  days: number;
  seed: number;
  method: "Gaussian" | "Bootstrap";
  zero: boolean;
};
export const defaults: Config = {
  weights: { AAPL: 20, NVDA: 20, JPM: 20, XOM: 20, WMT: 20 },
  capital: 10000,
  n: 10000,
  days: 252,
  seed: 42,
  method: "Gaussian",
  zero: false,
};
export function validateData(d: Prices) {
  if (
    !Array.isArray(d.symbols) ||
    !d.symbols.length ||
    d.symbols.length > 24 ||
    new Set(d.symbols).size !== d.symbols.length ||
    d.symbols.some(
      (s) => typeof s !== "string" || !/^[A-Z][A-Z0-9.-]{0,9}$/.test(s),
    )
  )
    throw Error("Use 1 to 24 unique uppercase tickers.");
  if (
    !Array.isArray(d.prices) ||
    !Array.isArray(d.dates) ||
    d.dates.length !== d.prices.length ||
    d.dates.length < 31 ||
    d.dates.length > 10000
  )
    throw Error("Provide 31 to 10,000 aligned price rows.");
  d.prices.forEach((row, i) => {
    const date = d.dates[i];
    if (
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      (i && date <= d.dates[i - 1])
    )
      throw Error("Dates must increase in YYYY-MM-DD format.");
    if (
      !Array.isArray(row) ||
      row.length !== d.symbols.length ||
      row.some((x) => !Number.isFinite(x) || x <= 0)
    )
      throw Error("Missing or invalid adjusted price on " + date);
  });
  return d;
}
export function factor(a: number[][]) {
  const L = a.map(() => Array(a.length).fill(0) as number[]);
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j <= i; j++) {
      let x = a[i][j];
      if (a[i].length !== a.length || !Number.isFinite(x) || x !== a[j][i])
        throw Error("Invalid covariance");
      for (let k = 0; k < j; k++) x -= L[i][k] * L[j][k];
      if (i === j) {
        if (x < 0 || (x === 0 && a[i][i] !== 0))
          throw Error(
            "Covariance is singular or indefinite. Remove redundant assets.",
          );
        L[i][j] = Math.sqrt(x);
      } else if (L[j][j]) L[i][j] = x / L[j][j];
      else if (x !== 0) throw Error("Invalid covariance");
    }
  return L;
}
export function allocation(weights: Config["weights"], names: string[]) {
  const values = Object.values(weights);
  if (
    Object.keys(weights).some((s) => !names.includes(s)) ||
    values.some((x) => !Number.isFinite(x) || x < 0) ||
    Math.abs(values.reduce((a, b) => a + b, 0) - 100) > 1e-7
  )
    throw Error("Each portfolio needs nonnegative weights totaling 100%.");
  return names.map((s) => (weights[s] ?? 0) / 100);
}
export function quantile(sorted: ArrayLike<number>, p: number) {
  const i = (sorted.length - 1) * p,
    j = Math.floor(i);
  return sorted[j] + (sorted[Math.ceil(i)] - sorted[j]) * (i - j);
}
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
export const levels = [1, 5, 25, 50, 75, 95, 99];
export function metrics(end: number[], dd: number[], capital: number) {
  const sorted = end.slice().sort((a, b) => a - b),
    draw = dd.slice().sort((a, b) => a - b);
  const losses = sorted.map((x) => capital - x).reverse();
  const expected = mean(end),
    median = quantile(sorted, 0.5);
  const stats: Record<string, number> = {
    expected,
    median,
    expectedReturn: expected / capital - 1,
    medianReturn: median / capital - 1,
    medianDD: quantile(draw, 0.5),
    dd95: quantile(draw, 0.95),
  };
  for (const p of levels) stats["p" + p] = quantile(sorted, p / 100);
  for (const p of [95, 99]) {
    const v = quantile(losses, p / 100);
    stats["var" + p] = v;
    stats["cvar" + p] = mean(losses.filter((x) => x >= v));
  }
  for (const p of [0, 10, 20, 30])
    stats["loss" + p] =
      losses.filter((x) => x > (capital * p) / 100).length / end.length;
  return stats;
}
// Mulberry32 with open-interval uniforms for Box-Muller
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
  };
}
export function simulate(
  d: Prices,
  c: Config,
  progress = (fraction: number) => {
    void fraction;
  },
) {
  validateData(d);
  const { n, days, capital, method, seed } = c;
  if (
    !Number.isInteger(n) ||
    n < 1000 ||
    n > 50000 ||
    ![21, 63, 126, 252, 504].includes(days) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4294967295 ||
    !(capital >= 0.01 && capital <= 1e12) ||
    !["Gaussian", "Bootstrap"].includes(method)
  )
    throw Error(
      "Use $0.01 to $1 trillion, 1,000 to 50,000 whole paths and a seed from 0 to 4294967295.",
    );
  const spy = d.symbols.includes("SPY");
  const names = d.symbols.filter(
    (s) => s in c.weights || s in (c.alternative ?? {}) || s === "SPY",
  );
  const w = allocation(c.weights, names),
    alt = c.alternative && allocation(c.alternative, names);
  const idx = names.map((s) => d.symbols.indexOf(s)),
    m = idx.length;
  const rows = d.prices
    .slice(1)
    .map((row, t) => idx.map((i) => Math.log(row[i] / d.prices[t][i])));
  const mu = idx.map((_, i) =>
    rows.every((r) => r[i] === rows[0][i])
      ? rows[0][i]
      : mean(rows.map((r) => r[i])),
  );
  // Remove machine rounding in percentage totals (e.g. six equal positions).
  const total = w.reduce((a, b) => a + b, 0);
  const otherTotal = alt?.reduce((a, b) => a + b, 0) ?? 1;
  const cov = mu.map((a, i) =>
    mu.map(
      (b, j) =>
        rows.reduce((v, r) => v + (r[i] - a) * (r[j] - b), 0) /
        (rows.length - 1),
    ),
  );
  const corr = cov.map((r, i) =>
    r.map((x, j) => x / Math.sqrt(cov[i][i] * cov[j][j])),
  );
  const L = method === "Gaussian" ? factor(cov) : [];
  const u = random(seed),
    z = new Float64Array(m),
    assets = new Float64Array(m);
  const grid = Array.from({ length: days + 1 }, () => new Float64Array(n));
  const end: number[] = [],
    dd: number[] = [],
    other: number[] = [],
    benchmark: number[] = [],
    paths: number[][] = [];
  const spyIndex = names.indexOf("SPY");
  let avg = 0,
    m2 = 0,
    count = 0;
  for (let k = 0; k < n; k++) {
    if (k % 256 === 0) progress((0.9 * k) / n);
    assets.fill(1);
    let peak = capital,
      prev = capital,
      worst = 0;
    grid[0][k] = capital;
    for (let t = 1; t <= days; t++) {
      const row = L.length ? null : rows[Math.floor(u() * rows.length)];
      if (!row)
        for (let i = 0; i < m; i += 2) {
          const radius = Math.sqrt(-2 * Math.log(u())),
            angle = 2 * Math.PI * u();
          z[i] = radius * Math.cos(angle);
          if (i + 1 < m) z[i + 1] = radius * Math.sin(angle);
        }
      let value = 0;
      for (let i = 0; i < m; i++) {
        let r = row ? row[i] : mu[i];
        if (!row) for (let j = 0; j <= i; j++) r += L[i][j] * z[j];
        assets[i] *= Math.exp(c.zero ? r - mu[i] : r);
        if (!(assets[i] > 0 && assets[i] < 1e280))
          throw Error(
            "Numerical overflow or underflow. Check prices or reduce horizon.",
          );
        value += assets[i] * w[i];
      }
      value = (value / total) * capital;
      grid[t][k] = value;
      peak = Math.max(value, peak);
      worst = Math.max(worst, 1 - value / peak);
      const ret = Math.log(value) - Math.log(prev),
        delta = ret - avg;
      avg += delta / ++count;
      m2 += delta * (ret - avg);
      prev = value;
    }
    if (k < 60) paths.push(grid.map((r) => r[k]));
    dd.push(worst);
    end.push(prev);
    if (alt)
      other.push(
        (capital / otherTotal) * assets.reduce((v, x, i) => v + x * alt[i], 0),
      );
    if (spy) benchmark.push(capital * assets[spyIndex]);
  }
  const fan = grid.map((r, i) => {
    if (i % 32 === 0) progress(0.9 + (0.1 * i) / grid.length);
    r.sort();
    return levels.map((p) => quantile(r, p / 100));
  });
  return {
    names,
    corr,
    paths,
    fan,
    end,
    dd,
    other,
    benchmark,
    stats: {
      ...metrics(end, dd, capital),
      volatility: Math.sqrt((252 * m2) / (count - 1)),
    } as Record<string, number>,
    config: c,
  };
}
export type Result = ReturnType<typeof simulate>;
