import { chromium } from "playwright";
import { buildApp } from "../server/main.ts";
import assert from "node:assert/strict";
const app = await buildApp(":memory:");
const base = await app.listen({ host: "127.0.0.1", port: 0 });
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader", "--enable-precise-memory-info"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window),
      cancel = window.cancelAnimationFrame.bind(window);
    const pending = new Set();
    window.requestAnimationFrame = (fn) => {
      const id = raf((t) => {
        pending.delete(id);
        fn(t);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
    window.cycles = () => pending.size;
  });
  const session = await page.context().newCDPSession(page);
  const metrics = async () => {
    await session.send("HeapProfiler.collectGarbage");
    const { metrics } = await session.send("Performance.getMetrics");
    return {
      cycles: await page.evaluate(() => window.cycles()),
      ...Object.fromEntries(
        metrics
          .filter((m) =>
            ["JSHeapUsedSize", "JSEventListeners", "Nodes"].includes(m.name),
          )
          .map((m) => [m.name, m.value]),
      ),
    };
  };
  await session.send("Performance.enable");
  await page.goto(base + "/new");
  const open = () => page.getByRole("link", { name: "Махнёмся?" }).click();
  const close = () => page.getByRole("link", { name: "Создать акцию" }).click();
  await page.route("**/art/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  await open();
  await close();
  await page.waitForTimeout(500);
  assert.equal(await page.locator("canvas").count(), 0);
  await page.unroute("**/art/**");
  const start = await page.evaluate(() => performance.now());
  await open();
  await page.locator("canvas").waitFor();
  const frame = await page.evaluate((t) => performance.now() - t, start);
  const perf = await page.evaluate(async () => {
    const times = [];
    for (let i = 0; i < 91; i++)
      times.push(
        await new Promise((resolve) => requestAnimationFrame(resolve)),
      );
    const dt = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b);
    const resources = performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("/art/"));
    return {
      median: dt[45],
      p95: dt[85],
      fps: 90000 / (times.at(-1) - times[0]),
      images: resources.length,
      bytes: resources.reduce((n, r) => n + r.encodedBodySize, 0),
    };
  });
  console.log("Chrome", browser.version(), { frame, ...perf });
  await close();
  await page.waitForTimeout(650);
  const before = await metrics();
  for (let i = 0; i < 10; i++) {
    await open();
    await page.locator("canvas").waitFor();
    assert.equal(await page.locator("canvas").count(), 1);
    await close();
    await page.locator("canvas").waitFor({ state: "detached" });
  }
  await page.waitForTimeout(900);
  const after = await metrics();
  console.log({ before, after, errors });
  assert.equal(after.cycles, 0);
  assert.deepEqual(errors, []);
  await open();
  await page.getByText("Попробовать на примере").click();
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Прожить 14 дней за 20 секунд").focus();
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await button("Пауза").waitFor();
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const stats = await page.locator(".signs").innerText();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await button("Продолжить").waitFor();
  assert.equal(await page.locator(".signs").innerText(), stats);
  await button("Продолжить").click();
  await page.getByLabel("Доля первых оплат").fill("0,4");
  await button("Продолжить").waitFor();
  await button("К итогу").click();
  assert.match(await page.locator(".signs").innerText(), /1 оплат.*1.350/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("История клиента").click();
  await page.getByText("1 350 ₽ с визита").waitFor({ timeout: 1000 });
  await button("Назад к улице").click();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("В начало").click();
  await button("Прожить 14 дней за 20 секунд").dblclick();
  await button("Пауза").waitFor();
  await button("К итогу").click();
  await page.route("**/art/assets/mint.png.webp*", (route) => route.abort());
  await page.reload();
  await page.getByText("Повторить загрузку").waitFor();
  await button("К итогу").click();
  await page.locator(".total").waitFor();
  await page.unroute("**/art/assets/mint.png.webp*");
  await button("Повторить загрузку").click();
  await page.locator("canvas").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Клавиатура, visibilitychange, смена сценария и reduced motion пройдены",
  );
} finally {
  await browser.close();
  await app.close();
}
