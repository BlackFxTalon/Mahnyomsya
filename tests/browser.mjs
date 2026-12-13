import { chromium } from "playwright";
import { buildApp } from "../server/main.ts";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
const output = "output/playwright/";
mkdirSync(output, { recursive: true });
const app = await buildApp(":memory:");
const base = await app.listen({ host: "127.0.0.1", port: 0 });
const browsers = [];
async function audit(page, name) {
  if (!process.env.VISUAL) return;
  const original = page.viewportSize();
  if (await page.locator(".canvas").count())
    await page.locator(".canvas canvas").waitFor();
  for (const width of [360, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({
      path: output + "audit-" + name + "-" + width + ".png",
      fullPage: true,
      animations: "disabled",
      mask: [page.locator(".links textarea:visible")],
      maskColor: "#d9efe5",
    });
    const issues = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          "body,button,.p-select,.p-togglebutton-label,.p-fieldset-legend,.p-accordionheader,.p-button,.p-dialog,.p-selectbutton",
        ),
      ]
        .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
        .map(
          (el) => el.className + " " + el.scrollWidth + "/" + el.clientWidth,
        ),
    );
    assert.deepEqual(issues, [], name + " " + width + " " + issues.join(", "));
  }
  await page.setViewportSize(original);
}
const errors = [],
  requests = [];
const btn = (page, name) => page.getByRole("button", { name, exact: true });
const click = (page, name) => btn(page, name).click();
const shot = async (page, file) =>
  page.screenshot({ path: output + file + ".png" });
const fit = async (page) =>
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "Горизонтальная прокрутка " + page.url(),
  );
const amount = async (page, number) =>
  assert.equal(
    (await page.locator(".amount").innerText()).replace(/\s/g, ""),
    number + "₽",
  );
async function open(channel, width) {
  const browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || channel,
    args: ["--enable-unsafe-swiftshader"],
  });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  page.on("request", (req) => {
    if (req.url().includes("/api/")) requests.push(req.postData() || req.url());
  });
  return page;
}
try {
  const a = await open("chrome", 1440);
  await a.goto(base);
  await a.locator("canvas").waitFor();
  const help = btn(a, "Как это работает");
  assert.equal(await help.locator("svg[aria-hidden=true]").count(), 1);
  await a.getByRole("heading", { name: "Подарок за подарок" }).waitFor();
  assert.equal(
    await a.getByRole("link", { name: "Создать акцию" }).getAttribute("href"),
    "/new",
  );
  for (const name of [
    "Как это работает",
    "Обратное направление",
    "Путь клиента",
  ]) {
    const action = btn(a, name);
    assert.ok(
      await action.evaluate((el) => {
        const { width, height } = el.getBoundingClientRect();
        return width >= 44 && height >= 44 && !!el.querySelector("svg");
      }),
    );
  }
  await a.keyboard.press("Tab");
  await a.keyboard.press("Tab");
  assert.ok(
    await help.evaluate(
      (el) =>
        el.matches(":focus-visible") &&
        parseFloat(getComputedStyle(el).outlineWidth) >= 2,
    ),
  );
  await a.keyboard.press("Shift+Tab");
  await help.hover();
  await a.waitForFunction(
    () =>
      getComputedStyle(document.querySelector("nav .p-button"))
        .backgroundColor !== "rgba(0, 0, 0, 0)",
  );
  await a.mouse.down();
  await a.waitForFunction(
    () =>
      Number(getComputedStyle(document.querySelector("nav .p-button")).scale) <
      1,
  );
  await a.mouse.up();
  await btn(a, "Понятно").waitFor();
  await audit(a, "help");
  await click(a, "Понятно");
  await a.getByRole("dialog").waitFor({ state: "hidden" });
  await a.mouse.move(0, 0);
  await audit(a, "home");
  await shot(a, "home");
  await a.setViewportSize({ width: 390, height: 844 });
  await fit(a);
  await shot(a, "mobile");
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.locator(".offer summary").click();
  await a.getByText(/только новым клиентам/).waitFor();
  await click(a, "Перевернуть конверт");
  assert.match(await a.locator(".offer").innerText(), /Мята → Ирис/);
  await click(a, "Путь клиента");
  await a.getByRole("heading", { name: "Путь Максима" }).waitFor();
  await a.waitForTimeout(1700);
  await shot(a, "reverse-walk");
  await a.getByText("1 200 ₽ с визита").waitFor();
  assert.match(
    await a.locator(".receipt").innerText(),
    /Ирис.*Букет.*Доставка/s,
  );
  await shot(a, "reverse-receipt");
  await click(a, "Назад к улице");
  assert.match(await a.locator(".offer").innerText(), /Мята → Ирис/);
  await click(a, "Обратное направление");
  assert.match(await a.locator(".offer").innerText(), /Ирис → Мята/);
  await click(a, "Путь клиента");
  await a.getByRole("heading", { name: "Путь Анны" }).waitFor();
  await a.waitForTimeout(2100);
  await shot(a, "walk");
  await a.getByText("1 350 ₽ с визита").waitFor();
  await audit(a, "story");
  await shot(a, "receipt");
  await click(a, "Назад к улице");
  await a.getByRole("link", { name: "Попробовать на примере" }).click();
  await amount(a, 24300);
  await audit(a, "demo");
  await click(a, "Прожить 14 дней за 20 секунд");
  await click(a, "×5");
  await click(a, "7");
  const stats = () => a.locator(".signs").innerText();
  const mid = await stats();
  await click(a, "История клиента");
  await a.setViewportSize({ width: 390, height: 844 });
  await a.getByText("Анна · вымышленный пример").waitFor();
  await a.getByText("1 350 ₽ с визита").waitFor();
  await shot(a, "mobile-receipt");
  await click(a, "Я — Ирис");
  await a.getByText("Максим · вымышленный пример").waitFor();
  await a.getByText("Ирис · Один визит").waitFor();
  assert.match(await a.locator(".receipt").innerText(), /Букет.*Доставка/s);
  await click(a, "Я — Мята");
  await a.getByText("Анна · вымышленный пример").waitFor();
  await click(a, "Назад к улице");
  assert.equal(await stats(), mid);
  assert(
    await btn(a, "История клиента").evaluate(
      (el) => el === document.activeElement,
    ),
  );
  await click(a, "К итогу");
  assert.match(await stats(), /20 оплат.*\n.*\n16 оплат/);
  assert.equal(
    (await a.locator(".total b").innerText()).replace(/\s/g, ""),
    "41100₽",
  );
  await click(a, "Скидка 15%");
  await amount(a, 19800);
  const percent = a.getByLabel("Для сравнения");
  await percent.fill("15,5");
  assert.equal(await percent.inputValue(), "15,5");
  await amount(a, 19550);
  await a.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await percent.evaluate((el) => getComputedStyle(el).transitionDuration),
    "0s",
  );
  await percent.fill("0");
  assert.equal(await percent.inputValue(), "0");
  await percent.fill("");
  assert.equal(await percent.inputValue(), "");
  assert.equal(await percent.getAttribute("aria-invalid"), "true");
  await percent.fill("15");
  await amount(a, 19800);
  await a.emulateMedia({ reducedMotion: "no-preference" });
  await a.evaluate(() => scrollTo(0, 0));
  for (const width of [360, 390, 768, 1440]) {
    await a.setViewportSize({ width, height: 900 });
    await fit(a);
    await shot(a, "compare-" + width);
    if (width === 390)
      await a
        .locator(".comparison")
        .screenshot({ path: output + "discount.png" });
    await a.evaluate(() => scrollTo(0, 0));
  }
  await audit(a, "compare");
  await click(a, "Вернуть подарок");
  await click(a, "Без акции");
  await amount(a, 0);
  assert.equal(await btn(a, "История клиента").count(), 0);
  const streetFrame = () => a.locator(".canvas canvas").screenshot();
  await click(a, "7");
  const paused = await streetFrame();
  await a.waitForTimeout(450);
  assert(paused.equals(await streetFrame()), "Прохожие движутся на паузе");
  await click(a, "Продолжить");
  await a.waitForTimeout(300);
  await click(a, "Пауза");
  assert(!paused.equals(await streetFrame()), "Прохожие не двигаются");
  await click(a, "7");
  assert(paused.equals(await streetFrame()), "Перемотка не восстановила кадр");
  await click(a, "К итогу");
  assert.equal(
    (await a.locator(".total b").innerText()).replace(/\s/g, ""),
    "0₽",
  );
  await click(a, "Подарок");
  await click(a, "Повторить");
  await a.locator(".total").waitFor();
  await click(a, "Предпросмотр приглашения");
  await audit(a, "preview");
  await click(a, "Посмотреть за партнёра");
  await amount(a, 16800);
  await click(a, "Предложить правку");
  await a.getByLabel("Лимит приёма").last().fill("10");
  await amount(a, 9600);
  await click(a, "Предпросмотр приглашения");
  await click(a, "Подтвердить правку");
  await click(a, "Я — Мята");
  await click(a, "Согласовать");
  await a.locator(".certificate").last().waitFor();
  assert.equal(await a.locator(".certificate").count(), 2);
  assert.equal(requests.length, 0);
  console.log("Демо, сравнение, история и поворот пройдены");
  await a.setViewportSize({ width: 360, height: 800 });
  await a.goto(base + "/new");
  await click(a, "Фотограф × Визажист");
  assert.equal(
    await a.getByLabel("Сфера деятельности").last().inputValue(),
    "Визажист",
  );
  await audit(a, "editor");
  await click(a, "Другая пара");
  assert.equal(
    await a.getByLabel("Сфера деятельности").first().inputValue(),
    "",
  );
  await click(a, "Фитнес × Массаж");
  await a
    .getByLabel("Название")
    .first()
    .fill("Студия здорового движения на набережной");
  await a.getByLabel("Название").last().fill("Баланс");
  for (const [field, values] of [
    ["Выдаст", ["275", "300"]],
    ["Лимит приёма", ["20", "30"]],
    ["Адрес", ["Улица Мира", "Площадь"]],
    ["Как записаться", ["В студии", "У стойки"]],
  ]) {
    for (const [i, v] of values.entries())
      await a.getByLabel(field).nth(i).fill(v);
  }
  for (const [label, v] of [
    ["Доля первых", "5"],
    ["Чек до", "5821"],
    ["Затраты без", "1243,52"],
    ["Себестоимость", "113"],
    ["Разовые", "171"],
  ])
    await a.getByLabel(label).fill(v);
  await fit(a);
  await audit(a, "filled");
  await a.goto(base + "/demo");
  await click(a, "Сбросить демо");
  await a.goto(base + "/new");
  assert.equal(await a.getByLabel("Затраты без").inputValue(), "1243,52");
  await click(a, "Предпросмотр приглашения");
  assert.doesNotMatch(
    await a.locator("main").innerText(),
    /1243|5821|Себестоимость/,
  );
  await a.context().setOffline(true);
  await click(a, "Создать ссылки и подтвердить условия");
  await a.getByRole("alert").waitFor();
  await audit(a, "offline");
  await a.context().setOffline(false);
  await click(a, "Создать ссылки и подтвердить условия");
  const invitation = await a
    .getByLabel("Скопировать ссылку", { exact: true })
    .inputValue();
  const owner = await a.getByLabel("Скопировать мою ссылку").inputValue();
  await a.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    }),
  );
  await click(a, "Скопировать ссылку");
  await a.getByText("Выделенный текст можно скопировать вручную.").waitFor();
  assert(!a.url().includes("#") && owner !== invitation);
  await fit(a);
  await audit(a, "links");
  const b = await open("msedge", 390);
  await b.emulateMedia({ reducedMotion: "reduce" });
  await b.goto(invitation);
  await btn(b, "Предложить правку").waitFor();
  await audit(b, "invite");
  await click(b, "Предложить правку");
  assert.equal(await b.getByLabel("Затраты без").inputValue(), "");
  await b.getByLabel("Лимит приёма").last().fill("10");
  await audit(b, "revision");
  await click(b, "Предпросмотр приглашения");
  await click(b, "Подтвердить правку");
  await b.getByText(/Версия 2/).waitFor();
  await click(a, "Обновить статус");
  await a.getByText(/30 → 10/).waitFor();
  await audit(a, "changes");
  await click(a, "Согласовать");
  await a.locator(".certificate img").last().waitFor();
  await b.reload();
  await b.locator(".certificate img").last().waitFor();
  await a.reload();
  await a.locator(".certificate img").last().waitFor();
  assert.equal(await a.getByLabel("Затраты без").inputValue(), "1243,52");
  assert.equal(await a.locator(".code").count(), 2);
  assert.deepEqual(
    await a.locator(".code").allTextContents(),
    await b.locator(".code").allTextContents(),
  );
  assert(
    !requests.some((r) =>
      /1243|5821|variable|costs|ticket|fixed|"rate"/.test(r),
    ),
  );
  await audit(a, "launch");
  const dl = a.waitForEvent("download");
  await a.getByText("Скачать CSV").click();
  assert.equal((await dl).suggestedFilename(), "учёт.csv");
  const img = await a.locator(".certificate img").first().getAttribute("src");
  const { data, width, height } = PNG.sync.read(
    Buffer.from(img.split(",")[1], "base64"),
  );
  const link = jsQR(new Uint8ClampedArray(data), width, height).data;
  assert(link.startsWith(base + "/gift/") && !link.includes("#"));
  await b.goto(link);
  await b.locator(".certificate").waitFor();
  await audit(b, "gift");
  assert.equal(await b.locator("nav,textarea,.links").count(), 0);
  assert.equal(
    await b.locator(".code").innerText(),
    await a.locator(".code").first().innerText(),
  );
  await b.goto(invitation);
  await b.getByText("Комплект для запуска").waitFor();
  assert(!b.url().includes("#"));
  await b.goto(base + "/gift/missing");
  await btn(b, "Повторить").waitFor();
  await audit(b, "invalid-gift");
  await b.goto(base + "/demo");
  await click(b, "К итогу");
  await amount(b, 24300);
  await b.getByText("Статичный режим", { exact: true }).waitFor();
  await fit(b);
  await audit(b, "static");
  await click(b, "Я — Ирис");
  await click(b, "Отказаться");
  await audit(b, "declined");
  await a.evaluate(() => {
    window.print = () => {};
  });
  await click(a.locator(".certificate").first(), "Печать или PDF");
  await a.emulateMedia({ media: "print" });
  await a.evaluate(() => (document.body.dataset.print = "test"));
  assert.equal(await a.locator(".certificate:visible").count(), 1);
  await a.pdf({ path: output + "certificate.pdf", format: "A4" });
  console.log("Два браузера, черновик, офлайн, QR, PDF и CSV пройдены");
  assert.deepEqual(errors, []);
} finally {
  await Promise.all(browsers.map((b) => b.close()));
  await app.close();
}
