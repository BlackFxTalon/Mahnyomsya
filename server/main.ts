import { mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import fastifyStatic from "@fastify/static";
import { createServer } from "./app.ts";
export async function buildApp(file: string) {
  const app = createServer(file);
  if (existsSync("dist/index.html")) {
    await app.register(fastifyStatic, { root: resolve("dist") });
    app.setNotFoundHandler((req, reply) => {
      if (
        (req.method === "GET" || req.method === "HEAD") &&
        /^\/(demo|new|exchange\/[\w-]+|gift\/[\w-]+)\/?$/.test(
          req.url.split("?")[0],
        )
      )
        return reply.sendFile("index.html");
      return reply.code(404).send({ error: "Страница не найдена" });
    });
  }
  return app;
}
if (import.meta.main) {
  mkdirSync("data", { recursive: true });
  const app = await buildApp(process.env.DB_FILE || "data/exchanges.sqlite");
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => void app.close());
  console.log(
    await app.listen({
      port: Number(process.env.PORT || 3100),
      host: process.env.HOST || "127.0.0.1",
    }),
  );
}
