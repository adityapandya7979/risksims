export default function Methodology() {
  return (
    <article className="prose">
      <h1>Methodology</h1>
      <p>
        Each Monte Carlo path describes one possible sequence of trading days.
        The default calibration contains 1,260 synthetic daily returns. All
        tickers, including SPY, represent fictional price histories in demo
        mode.
      </p>
      <h2>From prices to joint returns</h2>
      <p>
        For adjusted prices P, daily log return is{" "}
        <code>rₜ = ln(Pₜ / Pₜ₋₁)</code>. We average each column to get μ. Sample
        covariance Σ averages centered cross-products with denominator T − 1.
        Correlation divides each covariance by both standard deviations. It is
        undefined for constant returns.
      </p>
      <h2>Two ways to sample a day</h2>
      <p>
        Gaussian Monte Carlo generates independent standard normals z using
        Box-Muller and applies <code>r = μ + Lz</code>. Cholesky factorization
        gives a lower triangular L with <code>LLᵀ = Σ</code>. Constant assets
        need no shock. Redundant risky exposures can prevent factorization.
      </p>
      <p>
        Historical bootstrap draws a complete row with replacement each day.
        This keeps same-day relationships intact. In demo mode the rows are
        synthetic. Zero drift subtracts the sample mean vector from either model
        and does not force zero expected simple return.
      </p>
      <h2>Buy and hold</h2>
      <p>
        <code>Vₜ = V₀ Σᵢ wᵢ exp(Σₛ₌₁…ₜ rᵢₛ)</code>. Weights specify initial
        holdings. There is no rebalancing, leverage, tax or transaction cost.
        The second allocation and SPY share each path’s asset shocks. Volatility
        uses the sample standard deviation of all simulated daily portfolio log
        returns multiplied by √252.
      </p>
      <h2>Terminal losses and drawdown</h2>
      <p>
        Loss equals initial value minus final value. A positive value is a loss.
        VaR at 95% or 99% is that percentile of loss using linear interpolation.
        CVaR (expected shortfall) averages every loss at or above the threshold,
        including ties. Negative VaR indicates a gain at that quantile.
      </p>
      <p>
        Maximum drawdown is the largest <code>1 − Vₜ / maxₛ≤ₜ Vₛ</code> along a
        path, including starting capital in the peak. A path can finish
        profitable after a deep drawdown. Fan bands are cross-sectional
        percentiles recomputed each day.
      </p>
      <h2>Limitations</h2>
      <p>
        Sample means and correlations are uncertain and may shift. Independent
        days omit volatility clustering. Gaussian shocks can understate extreme
        events, while resampling cannot produce unseen single-day moves. Results
        depend on inputs and random sampling and are not predictions.
      </p>
      <h2 id="import">Import adjusted prices</h2>
      <p>
        Choose a local JSON file up to 10 MB. Include arrays named{" "}
        <code>symbols</code>, <code>dates</code> and <code>prices</code>. Supply
        1 to 24 uppercase tickers, 31 to 10,000 increasing YYYY-MM-DD dates and
        one row of positive prices per date in ticker order. Align missing days
        before importing. Include SPY to enable the benchmark. Use only data you
        have permission to process. The browser cannot verify provenance or
        adjustments.
      </p>
    </article>
  );
}
