import { chromium } from "playwright";
import { buildApp } from "../server/main.ts";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const app = await buildApp(":memory:");
const base = await app.listen({ host: "127.0.0.1", port: 0 });
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
mkdirSync("output/playwright", { recursive: true });
try {
  for (const [width, timezoneId] of [
    [1440, "Asia/Yekaterinburg"],
    [360, "America/Los_Angeles"],
    [320, "Europe/Moscow"],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height: 900 },
      timezoneId,
    });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (err) => errors.push(err.message));
    const button = (name) => p.getByRole("button", { name, exact: true });
    const shot = (name) =>
      p.screenshot({
        animations: "disabled",
        path: "output/playwright/" + name + width + ".png",
      });
    await p.goto(base + "/new");
    await p.locator(".p-datepicker").waitFor();
    assert.equal(await p.locator(".p-select").count(), 3);
    assert.equal(await p.locator(".p-toggleswitch").count(), 2);
    assert.equal(
      await p
        .locator(
          "select, details, input[type=date], input:not([data-pc-section])",
        )
        .count(),
      0,
    );
    assert.equal(await p.locator(".p-fieldset").count(), 2);
    assert.equal(await p.locator(".p-message").count(), 1);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await shot("editor");
    await p.evaluate(() => {
      window.transitions = [];
      document.addEventListener("transitionrun", (e) =>
        window.transitions.push([e.target.className, e.propertyName]),
      );
    });
    const checkTransition = async (selector, property) =>
      p.waitForFunction(
        ([selector, property]) =>
          window.transitions.some(
            ([target, key]) =>
              String(target).includes(selector) && key === property,
          ),
        [selector, property],
      );
    await button("Очистить черновик").hover();
    await checkTransition("p-button", "background-color");
    await p.mouse.down();
    await checkTransition("p-button", "scale");
    await p.mouse.move(0, 0);
    await p.mouse.up();
    await p.getByLabel("Название").first().focus();
    await checkTransition("p-inputtext", "border-top-color");
    if (width === 1440) {
      const tops = await p
        .locator(".economy .fields input")
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
      assert.equal(tops[0], tops[1]);
      assert.equal(tops[2], tops[3]);
    }
    await button("Как выбрать партнёра").click();
    await p.getByText(/Цветы дополняют/).waitFor();
    await button("Как выбрать партнёра").click();
    const date = p.locator("#start");
    const month = (await date.inputValue()).slice(2);
    await date.click();
    const panel = p.locator(".p-datepicker-panel");
    await panel.waitFor();
    await shot("calendar");
    await panel
      .locator(".p-datepicker-day")
      .filter({ hasText: /^15$/ })
      .first()
      .click();
    assert.equal(await date.inputValue(), "15" + month);
    const zone = p.getByRole("combobox", { name: "Часовой пояс" });
    await zone.click();
    await p.getByRole("option", { name: "Asia/Omsk" }).click();
    const bonus = p.getByRole("combobox", { name: "Вид бонуса" }).first();
    await bonus.click();
    await p.getByRole("option", { name: "Скидка" }).click();
    await p.getByLabel("Скидка, %").first().fill("12,5");
    assert.equal(await p.getByRole("switch").first().isChecked(), true);
    await p.locator(".p-toggleswitch").first().click();
    await checkTransition("p-toggleswitch", "background-color");
    await p.reload();
    assert.equal(await date.inputValue(), "15" + month);
    assert.match(await zone.innerText(), /Omsk/);
    assert.equal(await p.getByLabel("Скидка, %").first().inputValue(), "12,5");
    assert.equal(await p.getByRole("switch").first().isChecked(), false);
    await button("Очистить черновик").click();
    await button("Отмена").click();
    assert.match(await zone.innerText(), /Omsk/);
    await button("Очистить черновик").click();
    await button("Продолжить").click();
    await p.getByRole("alertdialog").waitFor({ state: "hidden" });
    assert.doesNotMatch(await zone.innerText(), /Omsk/);
    await p.goto(base + "/demo");
    const slider = p.getByRole("slider", { name: "День акции" });
    await slider.press("End");
    assert.equal(await slider.getAttribute("aria-valuenow"), "14");
    await slider.press("Home");
    assert.equal(await slider.getAttribute("aria-valuenow"), "0");
    const reset = await button("Сбросить демо").boundingBox();
    const role = await button("Я — Мята").boundingBox();
    assert.ok(Math.abs(reset.y - role.y) < 3);
    const marker = await slider.evaluate((el) => {
      const style = getComputedStyle(el, "::before");
      return [el.offsetWidth, parseFloat(style.width), style.left];
    });
    assert.ok(
      marker[2] === "auto" && marker[0] > marker[1],
      JSON.stringify(marker),
    );
    const gift = button("Подарок").locator(".p-togglebutton-label");
    assert.ok(await gift.evaluate((el) => el.offsetHeight < 30));
    await p.evaluate(() => {
      window.transitions = [];
      document.addEventListener("transitionrun", (e) =>
        window.transitions.push([e.target.className, e.propertyName]),
      );
    });
    await button("Скидка 15%").click();
    await checkTransition("p-togglebutton-content", "background-color");
    const percent = p.getByLabel("Для сравнения");
    await p.evaluate(() => {
      window.shifted = false;
      const amount = document.querySelector(".amount");
      new MutationObserver(() => {
        if (amount.style.transform) window.shifted = true;
      }).observe(amount, { attributes: true, attributeFilter: ["style"] });
    });
    await percent.fill("13");
    await p.waitForFunction(
      () =>
        window.shifted && !document.querySelector(".amount").style.transform,
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.evaluate(() => {
      window.shifted = false;
      window.transitions = [];
    });
    await percent.fill("12");
    await button("Вернуть подарок").hover();
    assert.equal(await p.evaluate(() => window.shifted), false);
    assert.deepEqual(await p.evaluate(() => window.transitions), []);
    await p.close();
    console.log(width, timezoneId, "OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await app.close();
}
