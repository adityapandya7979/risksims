import { memo, useState } from "react";
import Chart from "./chart";
import { levels, Result, quantile } from "@/lib/model";
import {
  ChartNoAxesCombined,
  ChartColumn,
  ChartPie,
  Grid2x2,
} from "lucide-react";
export const palette = [
  "#34d6a0",
  "#609afe",
  "#b193ff",
  "#ffb863",
  "#f27594",
  "#4dd6eb",
  "#a5d76b",
];
const [green, blue, purple, orange] = palette,
  red = "#ff7381",
  muted = "#929fae";
export const money = (x: number) =>
  x.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.abs(x) < 10 ? 2 : 0,
  });
export const pct = (x: number) => (x * 100).toFixed(2) + "%";
const compact = (x: number) =>
  "$" + (Math.abs(x) >= 1000 ? +(x / 1000).toFixed(1) + "k" : +x.toFixed(2));
const axis = {
  axisTick: { show: false },
  axisLine: { show: false },
  axisLabel: { color: muted, fontSize: 11, hideOverlap: true },
};
const yAxis = {
  ...axis,
  type: "value",
  scale: true,
  splitNumber: 5,
  splitLine: { lineStyle: { color: "#283039", type: "dashed" } },
  axisLabel: { ...axis.axisLabel, formatter: compact },
};
function Key({ color, label }: { color: string; label: string }) {
  return (
    <span className="key">
      <i style={{ background: color }} />
      {label}
    </span>
  );
}
function Trajectories({ r }: { r: Result }) {
  const [mode, set] = useState("Paths");
  const fan = mode === "Percentiles";
  const bands = [0, 1, 2, 4, 5, 6];
  const series = fan
    ? bands.map((j, k) => ({
        type: "line",
        name: "P" + levels[j],
        stack: "range",
        lineStyle: { width: 0 },
        showSymbol: false,
        areaStyle: {
          color: green,
          opacity: [0, 0.07, 0.14, 0.29, 0.14, 0.07][k],
        },
        data: r.fan.map((row) => row[j] - (k ? row[bands[k - 1]] : 0)),
      }))
    : r.paths.map((data) => ({
        type: "line",
        data,
        showSymbol: false,
        silent: true,
        lineStyle: {
          width: 1,
          color: data.at(-1)! < r.config.capital ? red : green,
          opacity: 0.27,
        },
      }));
  return (
    <section className="wide">
      <div className="panelTitle">
        <h2>
          <ChartNoAxesCombined />
          Portfolio trajectories
        </h2>
        <div className="segment">
          {["Paths", "Percentiles"].map((v) => (
            <button key={v} aria-pressed={mode === v} onClick={() => set(v)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        <Key color={green} label="Median" />
        <Key color={blue} label="95th percentile" />
        <Key color={orange} label="5th percentile" />
        <Key color={muted} label="Initial value" />
      </div>
      <Chart
        height={300}
        label="Simulated portfolio values in USD by trading day"
        option={{
          grid: { left: 60, right: 28, bottom: 34, top: 13 },
          tooltip: {
            trigger: "axis",
            confine: true,
            backgroundColor: "#151d24",
            borderColor: "#3d4955",
            textStyle: { color: "white" },
            formatter: (items: { dataIndex: number }[]) => {
              const i = items[0].dataIndex;
              return (
                "Day " +
                i +
                "<br>" +
                levels
                  .map((p, j) => "P" + p + "　" + money(r.fan[i][j]))
                  .reverse()
                  .join("<br>")
              );
            },
          },
          xAxis: {
            ...axis,
            type: "category",
            boundaryGap: false,
            data: r.fan.map((_, i) => i),
            axisLabel: {
              ...axis.axisLabel,
              interval: Math.ceil(r.config.days / 7) - 1,
              showMaxLabel: true,
            },
          },
          yAxis,
          series: [
            ...series,
            ...[1, 5, 3].map((j, i) => ({
              type: "line",
              name: "P" + levels[j],
              data: r.fan.map((row) => row[j]),
              showSymbol: false,
              lineStyle: {
                width: i === 2 ? 2.4 : 1.6,
                color: [orange, blue, green][i],
                type: i === 2 ? "solid" : "dashed",
              },
              markLine:
                i === 2
                  ? {
                      symbol: "none",
                      silent: true,
                      label: { show: false },
                      lineStyle: { color: muted, type: "dashed" },
                      data: [{ yAxis: r.config.capital }],
                    }
                  : undefined,
            })),
          ],
        }}
      />
      <div className="caption">
        Trading day · {fan ? "1st to 99th percentile bands" : "60 sample paths"}{" "}
        · All {r.config.n.toLocaleString()} simulations used for percentiles
      </div>
    </section>
  );
}
function Histogram({
  r,
  draw = false,
  tail = false,
}: {
  r: Result;
  draw?: boolean;
  tail?: boolean;
}) {
  const values = draw
    ? r.dd
    : tail
      ? r.end.map((x) => r.config.capital - x)
      : r.end;
  // Align a bin edge with the loss boundary so gains and losses never share a color.
  const low = Math.min(...values),
    high = Math.max(...values);
  const boundary = tail ? r.stats.var95 : r.config.capital;
  const split = !draw && low < boundary && boundary <= high;
  const step = (high - low) / 48 || 1;
  const below = split ? Math.ceil((boundary - low) / step) : 0;
  const min = split ? boundary - below * step : low;
  const bins = split
    ? below + Math.max(1, Math.ceil((high - boundary) / step))
    : high === low
      ? 1
      : 48;
  const counts = Array(bins).fill(0);
  const bin = (x: number) =>
    Math.min(
      bins - 1,
      Math.max(
        0,
        split
          ? below + Math.floor((x - boundary) / step)
          : Math.floor((x - min) / step),
      ),
    );
  values.forEach((x) => counts[bin(x)]++);
  const fmt = draw ? pct : money;
  const title = draw
    ? "Maximum drawdown"
    : tail
      ? "Terminal loss"
      : "Terminal portfolio value";
  return (
    <section>
      <div className="panelTitle">
        <h2>
          <ChartColumn />
          {title}
        </h2>
        <small>Frequency</small>
      </div>
      <div className="legend">
        {tail ? (
          <>
            <Key color={orange} label={"VaR 95% " + money(r.stats.var95)} />
            <Key color={red} label={"CVaR 95% " + money(r.stats.cvar95)} />
          </>
        ) : draw ? (
          <Key color={red} label="Peak-to-trough decline" />
        ) : (
          <>
            <Key color={red} label="Loss" />
            <Key color={green} label="Gain or flat" />
          </>
        )}
      </div>
      <Chart
        label={title + " frequency"}
        option={{
          grid: { top: 14, left: 48, right: 28, bottom: 34 },
          yAxis: { ...yAxis, scale: false, axisLabel: axis.axisLabel },
          xAxis: {
            ...axis,
            type: "category",
            data: counts.map(
              (_, i) =>
                fmt(min + i * step) +
                (bins === 1 ? "" : " to " + fmt(min + (i + 1) * step)),
            ),
            axisLabel: {
              ...axis.axisLabel,
              formatter: (_: string, i: number) =>
                draw
                  ? Math.round(100 * (min + i * step)) + "%"
                  : compact(min + i * step),
              interval: 9,
            },
          },
          series: [
            {
              type: "bar",
              name: "Paths",
              barWidth: "88%",
              data: counts.map((value, i) => ({
                value,
                itemStyle: {
                  color:
                    draw ||
                    (tail
                      ? i >= bin(r.stats.var95)
                      : split
                        ? i < below
                        : low < r.config.capital)
                      ? red
                      : green,
                },
              })),
              markLine: tail
                ? {
                    symbol: "none",
                    label: { show: false },
                    data: [
                      {
                        xAxis: bin(r.stats.var95),
                        lineStyle: { color: orange, width: 2 },
                      },
                      {
                        xAxis: bin(r.stats.cvar95),
                        lineStyle: { color: red, width: 2 },
                      },
                    ],
                  }
                : undefined,
            },
          ],
        }}
      />
    </section>
  );
}
function Donut({ r }: { r: Result }) {
  const entries = Object.entries(r.config.weights);
  return (
    <section>
      <div className="panelTitle">
        <h2>
          <ChartPie />
          Portfolio allocation
        </h2>
        <small>Buy &amp; hold</small>
      </div>
      <div className="donut">
        <div>
          <Chart
            label="Allocation in percent"
            option={{
              tooltip: { trigger: "item", formatter: "{b} · {d}%" },
              color: palette,
              series: [
                {
                  type: "pie",
                  radius: ["62%", "83%"],
                  label: { show: false },
                  padAngle: 2,
                  data: entries.map(([name, value]) => ({ name, value })),
                },
              ],
            }}
          />
          <strong>
            {entries.length}
            <small>Assets</small>
          </strong>
        </div>
        <div>
          {entries.map(([s, v], i) => (
            <div className="row" key={s}>
              <Key label={s} color={palette[i % palette.length]} />
              <b>{+v.toFixed(3)}%</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function Heat({ r }: { r: Result }) {
  const ax = {
    ...axis,
    type: "category",
    data: r.names,
    axisLabel: { ...axis.axisLabel, interval: 0 },
  };
  return (
    <section className="wide">
      <h2>
        <Grid2x2 />
        Daily log return correlations
      </h2>
      <div className="scroll">
        <div style={{ minWidth: r.names.length * 66 }}>
          <Chart
            label="Pairwise correlations"
            height={r.names.length * 44 + 90}
            option={{
              tooltip: {
                position: "top",
                formatter: ({ value: [x, y, v] }: { value: number[] }) =>
                  r.names[x] + " / " + r.names[y] + ": " + v.toFixed(3),
              },
              xAxis: ax,
              yAxis: ax,
              visualMap: {
                min: -1,
                max: 1,
                orient: "horizontal",
                left: "center",
                bottom: 0,
                inRange: { color: ["#ae344c", "#26323f", "#087759"] },
              },
              grid: { left: 65, right: 10, top: 10, bottom: 75 },
              series: [
                {
                  type: "heatmap",
                  data: r.corr.flatMap((row, y) =>
                    row
                      .map((v, x) => [x, y, v])
                      .filter((a) => Number.isFinite(a[2])),
                  ),
                  label: {
                    show: true,
                    color: "white",
                    formatter: ({ value }: { value: number[] }) =>
                      value[2].toFixed(2),
                  },
                },
              ],
            }}
          />
        </div>
      </div>
      <small>
        Includes SPY when available. Blank cells indicate undefined correlation.
      </small>
    </section>
  );
}
function Compare({ r }: { r: Result }) {
  const sets = [r.end, r.other, r.benchmark]
    .map((a, i) => ({
      name: ["Portfolio A", "Portfolio B", "SPY"][i],
      color: [green, purple, blue][i],
      data: a.slice().sort((a, b) => a - b),
    }))
    .filter((s) => s.data.length);
  return (
    <section className="wide">
      <h2>Terminal value by percentile</h2>
      <div className="legend">
        {sets.map((s) => (
          <Key key={s.name} {...s} label={s.name} />
        ))}
      </div>
      <Chart
        height={320}
        label="Portfolio and benchmark terminal percentiles"
        option={{
          xAxis: {
            ...axis,
            type: "category",
            data: levels.map((p) => "P" + p),
          },
          yAxis: { ...yAxis, scale: false },
          series: sets.map((s) => ({
            ...s,
            type: "bar",
            data: levels.map((p) => +quantile(s.data, p / 100).toFixed(2)),
          })),
        }}
      />
      {!r.other.length && (
        <p>
          Enable portfolio B in the allocation panel and run again to compare
          two allocations.
        </p>
      )}
      {!r.benchmark.length && <p>This dataset has no SPY series.</p>}
    </section>
  );
}
export default memo(function Plots({ r, tab }: { r: Result; tab: string }) {
  if (tab === "Compare") return <Compare r={r} />;
  if (tab === "Correlation") return <Heat r={r} />;
  if (tab === "Downside")
    return (
      <div className="plots">
        <Histogram r={r} tail />
        <Histogram r={r} draw />
      </div>
    );
  return (
    <div className="plots">
      <Trajectories r={r} />
      <Histogram r={r} />
      <Donut r={r} />
    </div>
  );
});
