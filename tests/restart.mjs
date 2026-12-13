import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { example } from "../src/data.ts";
import assert from "node:assert/strict";
const env = {
  ...process.env,
  PORT: "0",
  HOST: "127.0.0.1",
  DB_FILE: join(mkdtempSync(join(tmpdir(), "mah-")), "test.sqlite"),
};
async function run(check) {
  const proc = spawn(process.execPath, ["server/main.ts"], {
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    const [chunk] = await Promise.race([
      once(proc.stdout, "data"),
      once(proc, "exit").then(() => {
        throw Error("Сервер остановлен");
      }),
    ]);
    const url = chunk.toString().trim();
    assert((await fetch(url + "/demo")).ok);
    return await check(url + "/api/exchanges");
  } finally {
    if (proc.exitCode === null) {
      const exited = once(proc, "exit");
      proc.kill();
      await exited;
    }
  }
}
const { owner, id } = await run(async (base) => {
  const res = await fetch(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(example().terms),
  });
  assert.equal(res.status, 201);
  return res.json();
});
await run(async (base) => {
  const res = await fetch(base + "/" + id, {
    headers: { Authorization: "Bearer " + owner },
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).terms.B.limit, "20");
});
console.log(
  "Проверена выдача приложения и сохранность SQLite после рестарта процесса",
);
