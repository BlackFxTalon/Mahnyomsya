import { test, expect, afterEach } from "vitest";
import { createServer } from "../server/app.ts";
import { example } from "../src/data.ts";
import { validity } from "../src/domain/terms.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
let app: ReturnType<typeof createServer>;
afterEach(async () => {
  await app.close();
});
const base = "/api/exchanges";
async function create() {
  const t = example().terms;
  const res = await app.inject({ method: "POST", url: base, payload: t });
  expect(res.statusCode).toBe(201);
  const { id, owner, invite } = res.json();
  const call = (token: string, path = "", payload: object = { version: 1 }) =>
    app.inject({
      method: path ? "POST" : "GET",
      url: base + "/" + id + path,
      headers: { authorization: "Bearer " + token },
      payload: path ? payload : undefined,
    });
  return { call, owner, invite, t };
}
test("секрет, перевыпуск, границы данных, устаревшие согласия и перезапуск", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "exchange-")), "db.sqlite");
  app = createServer(file);
  const { call, owner, invite, t } = await create();
  expect((await call("bad")).statusCode).toBe(403);
  expect((await call(invite, "/invite")).statusCode).toBe(403);
  expect(
    (await call(invite, "/accept", { role: "A", version: 1 })).statusCode,
  ).toBe(400);
  expect(
    (
      await app.inject({
        method: "POST",
        url: base,
        payload: { ...t, A: { ...t.A, variable: "1000" } },
      })
    ).statusCode,
  ).toBe(400);
  const b = (await call(owner, "/invite")).json().invite;
  expect((await call(invite)).statusCode).toBe(403);
  const view = await call(b);
  expect(view.body).not.toContain(owner);
  expect(view.json()).toMatchObject({ role: "B", gifts: [] });
  t.B.limit = "10";
  const edit = await call(b, "/revisions", { version: 1, terms: t });
  expect(edit.json()).toMatchObject({
    version: 2,
    author: "B",
    previous: { B: { limit: "20" } },
    gifts: [],
  });
  expect((await call(owner, "/accept")).statusCode).toBe(409);
  expect((await call(owner, "/invite", { version: 2 })).statusCode).toBe(403);
  expect((await call(b, "/accept", { version: 2 })).statusCode).toBe(403);
  const [one, two] = await Promise.all(
    [1, 2].map(() => call(owner, "/accept", { version: 2 })),
  );
  expect(one.json().gifts).toHaveLength(2);
  expect(one.json()).toEqual(two.json());
  await app.close();
  app = createServer(file);
  expect((await call(b)).json().gifts).toEqual(one.json().gifts);
  const gift = await app.inject("/api/gifts/" + one.json().gifts[0].publicId);
  expect(gift.json()).toEqual(one.json().gifts[0]);
  for (const secret of [
    owner,
    b,
    "issued",
    "rate",
    "fixed",
    t.B.booking,
    one.json().gifts[1].code,
  ])
    expect(gift.body).not.toContain(secret);
  expect((await call(b, "/decline", { version: 2 })).statusCode).toBe(409);
});
test("незаполненное предложение можно отклонить, нельзя активировать", async () => {
  app = createServer();
  const { call, invite, t, owner } = await create();
  t.B.booking = "";
  expect(
    (await call(invite, "/revisions", { terms: t, version: 1 })).statusCode,
  ).toBe(200);
  expect((await call(owner, "/accept", { version: 2 })).statusCode).toBe(400);
  expect((await call(invite, "/decline", { version: 2 })).json().status).toBe(
    "declined",
  );
});
test("даты включительно с учётом зоны", () => {
  const status = (s: string) =>
    validity("2027-01-01", "Asia/Yekaterinburg", new Date(s + "Z"));
  expect(status("2026-12-31T18:59")).toBe("Скоро");
  expect(status("2026-12-31T19:00")).toBe("Действует");
  expect(status("2027-01-14T18:59")).toBe("Действует");
  expect(status("2027-01-14T19:00")).toBe("Завершено");
});
