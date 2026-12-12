# RiskSims

**Explore uncertainty. Quantify downside.**

[Launch the live simulator](https://risksims.vercel.app/) · [Read the methodology](https://risksims.vercel.app/methodology)

RiskSims is a browser-based Monte Carlo portfolio risk simulator. Change the holdings, compare two allocations under the same shocks and explore the difference between losing money at the horizon and suffering a drawdown along the way.

![Synthetic portfolio simulation in RiskSims](docs/dashboard.png)

[Percentile bands](docs/fan.png) · [Downside distributions](docs/downside.png) · [Portfolio comparison](docs/comparison.png) · [Mobile layout](docs/mobile.png)

## Run locally

Tested with Node.js 24, npm 11 and Python 3.11. Python is optional for the web app.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The first simulation runs automatically. No credentials, database or hosted Python service are required.

## Explore a scenario

1. Start with $10,000 equally allocated to AAPL, NVDA, JPM, XOM and WMT. All 21 demo series, including SPY, are **synthetic**. The five-year calibration uses 1,260 simulated daily returns and illustrative weekday labels.
2. Add or remove assets, set nonnegative percentages and normalize to 100%. Enable B to copy A and edit a second allocation. Holdings follow buy and hold.
3. Choose Gaussian Monte Carlo or whole-day bootstrap. Set 21, 63, 126, 252 or 504 trading days and 1,000 to 50,000 paths. Defaults are 252 days, 10,000 paths and seed 42. Zero log drift centers each asset's daily log returns.
4. Run or cancel. Pending edits leave the previous completed results on screen. On mobile, use **Edit** to jump to settings.
5. Switch between trajectories and percentile bands. Explore loss and drawdown distributions, pairwise correlations and terminal percentile comparisons. The summary cards and risk tables describe A. Compare includes SPY if supplied and B if enabled. Export A's summary as CSV or JSON. JSON includes run settings. Returns, probabilities, drawdowns and volatility are fractions.

## Architecture

- Next.js App Router and TypeScript render the simulator, methodology and about pages. Tailwind CSS, a shadcn/ui button, Lucide icons and Apache ECharts provide the interface.
- `app/page.tsx` owns configuration, file input and worker lifecycle. `lib/worker.ts` runs `lib/model.ts` off the UI thread. Cancellation terminates the worker. Local imports are never sent to a server.
- The worker updates progress every 256 paths. A day-by-path Float64 grid supports exact daily percentiles and uses about 193 MiB at the largest setting, before browser overhead. Use fewer paths on memory-constrained devices. Charts show 60 individual paths. Statistics use the full population.
- `research/` contains the independent NumPy, pandas and SciPy implementation, price preparation and Matplotlib notebook. It is separate from web deployment.

## Model and interpretation

Prices become log returns via `r[t] = ln(P[t] / P[t-1])`. The Gaussian model estimates the daily mean vector and sample covariance using T−1 in the denominator. Cholesky factorization gives `L Lᵀ = Σ`. Each simulated day uses `μ + Lz` with independent standard normal components in z. Constant assets require no shock. Invalid factorizations produce an error.

Bootstrap resamples an entire return row with replacement for each day. This preserves simultaneous cross-asset moves. For either method, zero drift subtracts μ. Portfolio value is the sum of each original dollar allocation multiplied by the exponential of that asset's cumulative log return.

- Terminal loss is starting capital less terminal value. VaR is the interpolated 95th or 99th loss percentile. Expected shortfall averages losses at or above that cutoff, including ties. A negative VaR indicates a gain at the cutoff.
- Maximum drawdown is the largest fractional decline from a running peak including day zero. The dashboard gives its median and 95th percentile. Loss probabilities use strict thresholds at the horizon.
- Annualized volatility is the sample standard deviation of pooled simulated daily portfolio log returns times √252. Daily fan percentiles are calculated independently at each step using linear interpolation at rank (N−1)p.
- Both allocations and SPY share shocks within a run. Changing the set of simulated assets can change the seeded stream. The browser uses Mulberry32 and Box-Muller. NumPy uses its own generator. The shared fixture checks deterministic results across languages. Random paths differ between implementations.

Returns are assumed independent over time. Gaussian tails can miss extreme moves, while bootstrap cannot invent unseen daily shocks. Estimates can change with the sample and omit structural shifts, taxes, costs and liquidity constraints. Educational use only. Simulations are hypothetical and do not predict markets or provide investment advice.

## Research and local data

From PowerShell at the repository root, create an isolated environment.

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r research/requirements.txt
.venv\Scripts\python research/prices.py
.venv\Scripts\python -m pytest research -q
```

On macOS or Linux use `.venv/bin/python`. The generator rebuilds only `public/demo.json` with factor-model seed 27, chosen volatilities and drifts. Open [RiskSims.ipynb](research/RiskSims.ipynb) in a Jupyter-compatible editor with the project kernel and `research/` as the working directory. Run from the first installation cell.

The synthetic walk-forward experiment fits one-day Gaussian VaR to the previous 252 simple portfolio returns at each date. Every forecast starts at target weights. The observed exceedances were 47/1,008 (4.66%, expected 5%) and 7/1,008 (0.69%, expected 1%). Overlapping training windows and few extremes limit interpretation. This checks a one-day approximation on synthetic data.

For authorized local research, set the notebook mode to `historical`. The yfinance adapter requests adjusted closes from Yahoo Finance, sorts dates, removes incomplete rows across the chosen universe and records exclusions. Gaps can combine multiple days into a single return. Failed collection raises an error. Use `export_local(data)` only if permitted. Keep market data, derived datasets and notebook outputs private under the applicable source terms. Clear notebook outputs before committing.

### Import schema

Use **Import price JSON** with up to 10 MB of UTF-8 JSON. Required arrays are listed below.

| Field | Meaning |
| --- | --- |
| symbols | 1 to 24 distinct uppercase ticker strings, up to 10 characters, starting with a letter |
| dates | 31 to 10,000 strictly increasing ISO dates (YYYY-MM-DD) |
| prices | One array per date, one positive finite adjusted USD price per ticker in symbol order |

The pipeline also writes source, calibrated date, dropped row count, daily mean, annualized volatility, daily covariance and correlation (null when undefined). The browser recalculates estimates from prices. See [the synthetic example](public/demo.json). Do not place private files in public or commit them. The ignored `local/` folder is intended for private exports.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
node tests/browser.mjs
```

The Playwright smoke test needs installed Google Chrome and a production build. It starts a temporary loopback server on port 3487, checks desktop and mobile behavior, changes inputs, tests comparison, export, cancellation and local import, refreshes screenshots and closes the server. Use `npm start` to inspect the production build manually. Python tests are listed above.

## GitHub and Vercel

[RiskSims on Vercel](https://risksims.vercel.app/) runs from the [public GitHub repository](https://github.com/adityapandya7979/risksims). The production build uses the Next.js preset, Node.js 24, the npm lockfile and the default output directory. The project root is the repository root. No runtime secrets are required.

To deploy a fork, import the repository in Vercel and select the settings above. For automatic deployments, connect GitHub under Project Settings → Git and use `main` for production and feature branches for previews. After deploying, check that the synthetic simulation completes and that changing the initial investment updates the results.

## License

[MIT](LICENSE) covers the project code. The [shadcn/ui notice](docs/shadcn-LICENSE.md) applies to the adapted button. Third-party market data remains subject to its provider's terms.
