const links = { GitHub: "", "Developer profile": "" };
export default function About() {
  return (
    <article className="prose">
      <h1>About RiskSims</h1>
      <p>Explore uncertainty. Quantify downside.</p>
      <h2>What could happen to a portfolio?</h2>
      <p>
        RiskSims lets you change a buy-and-hold allocation and examine its range
        of outcomes. Compare terminal losses with declines along the way, or
        test how a Gaussian model differs from resampling observed returns.
      </p>
      <h2>Architecture</h2>
      <p>
        Next.js serves the simulator and a synthetic price file. A TypeScript
        Web Worker calibrates the model and simulates paths inside your browser.
        Apache ECharts renders the results. Imports stay on your device. Python,
        NumPy, pandas and SciPy provide an independent reference implementation
        and walk-forward research notebook.
      </p>
      <h2>Project links</h2>
      {Object.entries(links).map(([k, v]) => (
        <p key={k}>{v ? <a href={v}>{k}</a> : k + " · Coming soon"}</p>
      ))}
    </article>
  );
}
