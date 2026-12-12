import { chromium } from "playwright";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const url = "http://127.0.0.1:3487";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3487"],
  { stdio: "inherit" },
);
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1050 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  page.setDefaultTimeout(15000);
  for (let i = 0; i < 50; i++) {
    if (await fetch(url).catch(() => null)) break;
    await new Promise((res) => setTimeout(res, 200));
  }
  await page.goto(url);
  const done = async () => {
    await page.getByText("Simulation complete", { exact: false }).waitFor();
    await page.locator("canvas").first().waitFor();
  };
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const value = () => page.locator(".cards strong").first().innerText();
  await done();
  await page.waitForTimeout(500);
  console.log(await page.locator(".cards").innerText());
  await page.screenshot({ path: "docs/dashboard.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: "docs/mobile.png" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1440, height: 960 });
  const before = await value();
  await click("Percentiles");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "docs/fan.png" });
  await page.getByLabel("Initial investment").fill("20000");
  await click("Run simulation");
  await done();
  assert.notEqual(await value(), before);
  await page.getByLabel("Compare portfolio B").check();
  await page.getByLabel("AAPL weight").last().fill("40");
  await page.getByRole("button", { name: "Normalize" }).last().click();
  await page
    .getByRole("combobox", { name: /Method/ })
    .selectOption("Bootstrap");
  await click("Run simulation");
  await done();
  await click("Compare");
  await page.getByText("Portfolio B", { exact: true }).last().waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "docs/comparison.png" });
  for (const t of ["Correlation", "Downside", "Overview"]) {
    await click(t);
    await page.waitForTimeout(200);
    if (t === "Downside") await page.screenshot({ path: "docs/downside.png" });
  }
  await click("Export");
  const download = page.waitForEvent("download");
  await click("Summary JSON");
  assert.equal(
    JSON.parse(readFileSync(await (await download).path(), "utf8")).config
      .method,
    "Bootstrap",
  );
  await page.getByLabel("Simulations", { exact: true }).fill("50000");
  await click("Run simulation");
  await page.getByRole("button", { name: /Cancel/ }).click();
  const data = {
    symbols: ["ABC"],
    prices: Array.from({ length: 31 }, () => [100]),
    dates: Array.from(
      { length: 31 },
      (_, i) => "2025-01-" + String(i + 1).padStart(2, "0"),
    ),
  };
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "prices.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await page.getByText("Imported prices", { exact: true }).waitFor();
  await done();
  assert.equal(await value(), "$10,000");
  for (const path of ["/methodology", "/about"])
    assert.equal((await page.goto(url + path)).status(), 200);
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser?.close();
  server.kill();
}
