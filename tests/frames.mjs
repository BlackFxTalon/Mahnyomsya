import { chromium } from "playwright";
import { buildApp } from "../server/main.ts";
import { readFileSync, mkdirSync } from "node:fs";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
const manifest = JSON.parse(readFileSync("art/manifest.json", "utf8"));
assert.equal(manifest.status, "ready");
const app = await buildApp(":memory:");
const base = await app.listen({ host: "127.0.0.1", port: 0 });
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const output = "output/playwright/";
mkdirSync(output, { recursive: true });
try {
  for (const [kind, width, height] of [
    ["desktop", 1440, 880],
    ["mobile", 390, 260],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 1100 } });
    await page.goto(base + "/demo");
    await page.locator("canvas").waitFor();
    // Measure the actual renderer at the reference resolution, independently of page margins.
    await page.addStyleTag({
      content:
        ".canvas {position:fixed!important; inset:0!important; width:" +
        width +
        "px!important; height:" +
        height +
        "px!important; z-index:1000} .composition{container-type:normal!important} .stage{overflow:visible!important}",
    });
    await page.waitForFunction(
      ([w, h]) => {
        const el = document.querySelector("canvas");
        return el?.width === w && el.height === h;
      },
      [width, height],
    );
    const capture = await page
      .locator("canvas")
      .screenshot({ path: output + kind + "-street.png" });
    const actual = PNG.sync.read(capture);
    const ref = PNG.sync.read(
      readFileSync("art/" + manifest.referenceFrames[kind].street),
    );
    assert.deepEqual([actual.width, actual.height], [ref.width, ref.height]);
    let delta = 0,
      large = 0;
    for (let i = 0; i < ref.data.length; i += 4) {
      let pixel = 0;
      for (let c = 0; c < 3; c++)
        pixel += Math.abs(actual.data[i + c] - ref.data[i + c]);
      delta += pixel / 3;
      if (pixel > 100) large++;
    }
    const mean = delta / (width * height);
    console.log(
      kind,
      "mean absolute channel difference",
      mean.toFixed(2),
      "large pixel deviations",
      ((large / (width * height)) * 100).toFixed(2) + "%",
    );
    assert(mean < 20, "Проверьте сборку слоёв " + kind);
    await page.close();
  }
} finally {
  await browser.close();
  await app.close();
}
