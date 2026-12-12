"use client";
import { useState, useRef, useEffect, useEffectEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  SlidersHorizontal,
  RotateCcw,
  Plus,
  X,
  Play,
  Download,
  TrendingUp,
  ChartCandlestick,
  ShieldAlert,
  Activity,
  Database,
  Upload,
  Check,
  ChevronDown,
} from "lucide-react";
import {
  Config,
  defaults,
  Prices,
  Result,
  validateData,
  levels,
} from "@/lib/model";
import Plots, { money, pct, palette } from "@/components/plots";

function Weights({
  weights,
  change,
  names,
}: {
  weights: Config["weights"];
  change: (w: Config["weights"]) => void;
  names: string[];
}) {
  const sum = Object.values(weights).reduce((a, b) => a + b, 0),
    entries = Object.entries(weights);
  const distribute = (equal: boolean) =>
    change(
      Object.fromEntries(
        entries.map(([s, x]) => [
          s,
          equal ? 100 / entries.length : (100 * x) / sum,
        ]),
      ),
    );
  return (
    <>
      {entries.map(([s, x], i) => (
        <div className="asset" key={s}>
          <i style={{ background: palette[i % palette.length] }} />
          {s}
          <label>
            <input
              aria-label={s + " weight"}
              type="number"
              step="any"
              value={Number.isNaN(x) ? "" : +x.toFixed(6)}
              onChange={(e) =>
                change({ ...weights, [s]: e.target.valueAsNumber })
              }
            />
            %
          </label>
          <button
            aria-label={"Remove " + s}
            onClick={() =>
              change(Object.fromEntries(entries.filter(([name]) => name !== s)))
            }
          >
            <X size={15} />
          </button>
        </div>
      ))}
      <div className="row tools">
        <label className="add">
          <Plus size={15} />
          Add asset
          <select
            aria-label="Add asset"
            value=""
            onChange={(e) => change({ ...weights, [e.target.value]: 0 })}
          >
            <option value="" disabled>
              Select ticker
            </option>
            {names
              .filter((s) => !(s in weights))
              .map((s) => (
                <option key={s}>{s}</option>
              ))}
          </select>
        </label>
        <button disabled={!entries.length} onClick={() => distribute(true)}>
          Equal weight
        </button>
        <button
          disabled={!(sum > 0) || entries.some(([, v]) => v < 0)}
          onClick={() => distribute(false)}
        >
          Normalize
        </button>
      </div>
      <div className="row total">
        Total weight{" "}
        <span className={Math.abs(sum - 100) < 1e-7 ? "positive" : "negative"}>
          {Math.abs(sum - 100) < 1e-7 && <Check size={14} />}{" "}
          {Number.isFinite(sum) ? +sum.toFixed(6) : "?"}%
        </span>
      </div>
    </>
  );
}
function download(r: Result, source: string, type: string) {
  const payload = { source, config: r.config, stats: r.stats };
  const link = document.createElement("a");
  const csv =
    "metric,value\n" +
    Object.entries(r.stats)
      .map(([k, v]) => k + "," + v)
      .join("\n") +
    "\nmode," +
    source;
  link.href = URL.createObjectURL(
    new Blob([type === "csv" ? csv : JSON.stringify(payload, null, 2)], {
      type: type === "csv" ? "text/csv" : "application/json",
    }),
  );
  link.download = "risksims-" + source + "." + type;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function Analytics({ r, tab }: { r: Result; tab: string }) {
  const s = r.stats;
  const cards = [
    {
      title: "Expected value",
      value: money(s.expected),
      detail:
        (s.expectedReturn >= 0 ? "+" : "") + pct(s.expectedReturn) + " return",
      icon: TrendingUp,
      color: s.expectedReturn >= 0 ? "positive" : "negative",
    },
    {
      title: "Median value",
      value: money(s.median),
      detail:
        (s.medianReturn >= 0 ? "+" : "") + pct(s.medianReturn) + " return",
      icon: ChartCandlestick,
      color: s.medianReturn >= 0 ? "positive" : "negative",
    },
    {
      title: "Value at Risk",
      value: money(s.var95),
      detail: "95% confidence",
      icon: ShieldAlert,
      color: "negative",
    },
    {
      title: "Probability of loss",
      value: pct(s.loss0),
      detail: "At horizon end",
      icon: Activity,
      color: "negative",
    },
  ];
  return (
    <>
      <div className="cards">
        {cards.map(({ title, value, detail, icon: Icon, color }, i) => (
          <section key={title}>
            <div className="row">
              {title}
              <Icon className={color} size={17} />
            </div>
            <strong className={i > 1 ? color : ""}>{value}</strong>
            <small className={i < 2 ? color : ""}>{detail}</small>
          </section>
        ))}
      </div>
      <Plots r={r} tab={tab} />
      <div className="plots details">
        <section>
          <h2>Risk summary</h2>
          {Object.entries({
            volatility: "Annualized volatility¹",
            var95: "95% VaR",
            cvar95: "95% expected shortfall",
            var99: "99% VaR",
            cvar99: "99% expected shortfall",
            medianDD: "Median maximum drawdown",
            dd95: "95th percentile drawdown",
          }).map(([k, label]) => (
            <div className="row" key={k}>
              {label}
              <b>{k.includes("var") ? money(s[k]) : pct(s[k])}</b>
            </div>
          ))}
          <small>¹ Pooled simulated daily log return SD × √252</small>
        </section>
        <section>
          <h2>Terminal outcomes</h2>
          {levels.map((p) => (
            <div className="row" key={p}>
              P{p}
              <b>{money(s["p" + p])}</b>
            </div>
          ))}
          <small>Probability of losing more than</small>
          <div className="row">
            {[10, 20, 30].map((p) => (
              <span key={p}>
                {p}%　<b>{pct(s["loss" + p])}</b>
              </span>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
export default function Page() {
  const [dataset, setData] = useState<Prices>(),
    [demo, setDemo] = useState<Prices>(),
    [config, setConfig] = useState(defaults),
    [r, result] = useState<Result>(),
    [tab, setTab] = useState("Overview"),
    [error, fail] = useState(""),
    [progress, setProgress] = useState<number>(),
    [show, setShow] = useState(false);
  const worker = useRef<Worker | null>(null);
  const busy = progress !== undefined;
  const update = (partial: Partial<Config>) =>
    setConfig({ ...config, ...partial });
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    setProgress(undefined);
  }
  function run(data: Prices, c: Config) {
    stop();
    fail("");
    setProgress(0);
    const w = new Worker(new URL("../lib/worker.ts", import.meta.url));
    worker.current = w;
    w.onmessage = ({ data }) => {
      if (worker.current !== w) return;
      if (data.progress !== undefined) return setProgress(data.progress);
      stop();
      if (data.error) fail(data.error);
      else result(data.result);
    };
    w.onerror = () => {
      fail("Worker failed. Try fewer simulations.");
      stop();
    };
    w.postMessage({ dataset: data, config: c });
  }
  function load(data: Prices, isDemo = false) {
    const first = data.symbols.slice(0, 5);
    const c = isDemo
      ? defaults
      : {
          ...defaults,
          weights: Object.fromEntries(
            first.map((s) => [s, 100 / first.length]),
          ),
        };
    setConfig(c);
    setData(data);
    result(undefined);
    setTab("Overview");
    run(data, c);
  }
  const initialLoad = useEffectEvent((d: Prices) => load(d, true));
  useEffect(() => {
    const abort = new AbortController();
    fetch("/demo.json", { signal: abort.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!abort.signal.aborted) {
          setDemo(validateData(d));
          initialLoad(d);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted)
          fail("Cannot load demo prices. Reload the page.");
      });
    return () => {
      abort.abort();
      worker.current?.terminate();
    };
  }, []);
  const synthetic = dataset === demo;
  const mode = synthetic ? "Synthetic demo" : "Imported prices";
  const field = (label: string, k: "capital" | "n" | "seed") => (
    <label>
      {label}
      <input
        type="number"
        value={Number.isNaN(config[k]) ? "" : config[k]}
        onChange={(e) => update({ [k]: e.target.valueAsNumber })}
      />
    </label>
  );
  const dirty = r && JSON.stringify(config) !== JSON.stringify(r.config);
  return (
    <main>
      <aside id="settings">
        <div className="panelTitle">
          <h2>
            <SlidersHorizontal />
            Configuration
          </h2>
          <button
            className="reset"
            onClick={() => dataset && load(dataset, synthetic)}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
        <div className="block">
          <div className="row">
            <h3>Portfolio {config.alternative && "A"}</h3>
            <small>{Object.keys(config.weights).length} assets</small>
          </div>
          <Weights
            weights={config.weights}
            change={(weights) => update({ weights })}
            names={dataset?.symbols ?? []}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={!!config.alternative}
              onChange={(e) =>
                update({
                  alternative: e.target.checked
                    ? { ...config.weights }
                    : undefined,
                })
              }
            />
            Compare portfolio B
          </label>
          {config.alternative && (
            <>
              <h3>Portfolio B</h3>
              <Weights
                weights={config.alternative}
                change={(alternative) => update({ alternative })}
                names={dataset?.symbols ?? []}
              />
            </>
          )}
        </div>
        <div className="block fields">
          <h3>Simulation settings</h3>
          {field("Initial investment ($)", "capital")}
          <label>
            Method
            <select
              value={config.method}
              onChange={(e) =>
                update({ method: e.target.value as Config["method"] })
              }
            >
              <option value="Gaussian">Gaussian Monte Carlo</option>
              <option value="Bootstrap">Historical bootstrap</option>
            </select>
          </label>
          <div className="split">
            <label>
              Horizon
              <select
                value={config.days}
                onChange={(e) => update({ days: +e.target.value })}
              >
                {[21, 63, 126, 252, 504].map((n) => (
                  <option key={n} value={n}>
                    {n} days
                  </option>
                ))}
              </select>
            </label>
            {field("Simulations", "n")}
          </div>
          {field("Random seed", "seed")}
          <label className="check">
            <input
              type="checkbox"
              checked={config.zero}
              onChange={(e) => update({ zero: e.target.checked })}
            />
            Zero log drift
          </label>
        </div>
        <div className="run">
          {error && (
            <p role="alert" className="negative">
              {error}
            </p>
          )}
          <Button
            className="primary"
            disabled={!dataset}
            onClick={() => (busy ? stop() : dataset && run(dataset, config))}
          >
            {busy ? (
              <>
                <X />
                Cancel · {Math.round(progress * 100)}%
              </>
            ) : (
              <>
                <Play fill="currentColor" />
                Run simulation
              </>
            )}
          </Button>
        </div>
        <div className="block data">
          <h3>Calibration data</h3>
          <p>
            {mode} · {dataset && dataset.dates.length - 1} returns
            <br />
            {dataset?.dates[0]} to {dataset?.dates.at(-1)}
          </p>
          <label className="add">
            <Upload size={14} />
            Import price JSON
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  if (file.size > 10000000) throw Error("File exceeds 10 MB");
                  const data = validateData(JSON.parse(await file.text()));
                  if (data.source?.startsWith("Synthetic"))
                    throw Error("Use demo mode for the synthetic file.");
                  load(data);
                } catch (e) {
                  fail("Import failed. " + String(e));
                }
              }}
            />
          </label>
          {!synthetic && (
            <button onClick={() => demo && load(demo, true)}>
              Restore demo
            </button>
          )}
          <a href="/methodology#import">File format</a>
        </div>
      </aside>
      <article>
        <div className="heading">
          <div>
            <h1>Portfolio simulation</h1>
            <p>Explore uncertainty. Quantify downside.</p>
          </div>
          <div className="actions">
            <a className="mobile" href="#settings">
              Edit
            </a>
            <span className="badge">
              <Database size={14} />
              {mode}
            </span>
            <div className="export">
              <Button
                variant="outline"
                disabled={!r}
                onClick={() => setShow(!show)}
                aria-expanded={show}
              >
                <Download />
                Export
                <ChevronDown />
              </Button>
              {show && r && (
                <div>
                  {["CSV", "JSON"].map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        download(
                          r,
                          synthetic ? "synthetic" : "imported",
                          t.toLowerCase(),
                        );
                        setShow(false);
                      }}
                    >
                      Summary {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="tabs">
          {["Overview", "Downside", "Correlation", "Compare"].map((t) => (
            <button key={t} onClick={() => setTab(t)} aria-pressed={t === tab}>
              {t}
            </button>
          ))}
        </div>
        <div className="status" role="status">
          <i />
          {busy
            ? "Simulating · " + Math.round(progress * 100) + "%"
            : dirty
              ? "Settings changed · showing last run"
              : r
                ? "Simulation complete"
                : "Awaiting simulation"}
          {r && (
            <span>
              {r.config.method} · {r.config.n.toLocaleString()} paths ·{" "}
              {r.config.days} trading days · {money(r.config.capital)}
            </span>
          )}
        </div>
        {r && <Analytics r={r} tab={tab} />}
      </article>
    </main>
  );
}
