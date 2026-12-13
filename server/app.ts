import Fastify from "fastify";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import {
  termsSchema,
  roles,
  missing,
  publish,
  validity,
  type Terms,
  type Exchange,
  type Role,
} from "../src/domain/terms.ts";

const key = (bytes = 32) => randomBytes(bytes).toString("base64url");
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const version = z.number().int().positive();
const action = z.strictObject({ version });
const revision = z.strictObject({ version, terms: termsSchema });
type Row = {
  id: string;
  a: string;
  b: string;
  version: number;
  status: Exchange["status"];
  answered: number;
};
type Revision = { author: Role; terms: string };
type Certificate = { public_id: string; code: string; role: Role };
class Failure extends Error {
  statusCode: number;
  constructor(code: number, message: string) {
    super(message);
    this.statusCode = code;
  }
}
const conflict = () =>
  new Failure(409, "Условия изменились. Проверьте текущую версию.");
const denied = () =>
  new Failure(403, "Ссылка недействительна. Запросите новую.");
export function createServer(file = ":memory:") {
  const app = Fastify({ logger: false, bodyLimit: 16384 });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS exchanges(id TEXT PRIMARY KEY,a TEXT,b TEXT,version INTEGER,status TEXT,answered INTEGER);
 CREATE TABLE IF NOT EXISTS revisions(id TEXT,version INTEGER,author TEXT,terms TEXT,PRIMARY KEY(id,version));
 CREATE TABLE IF NOT EXISTS gifts(public_id TEXT PRIMARY KEY,code TEXT UNIQUE,id TEXT,version INTEGER,role TEXT,UNIQUE(id,role));`);
  app.addHook("onClose", async () => db.close());
  app.addHook("onRequest", async (req, reply) => {
    reply
      .header("Referrer-Policy", "no-referrer")
      .header("X-Content-Type-Options", "nosniff");
    if (req.url.startsWith("/api/")) reply.header("Cache-Control", "no-store");
  });
  app.setErrorHandler((e, _, reply) => {
    if (e instanceof Failure)
      return reply.code(e.statusCode).send({ error: e.message });
    if (
      e instanceof z.ZodError ||
      (e instanceof Error && "statusCode" in e && Number(e.statusCode) < 500)
    )
      return reply.code(400).send({ error: "Проверьте поля и формат данных." });
    return reply
      .code(500)
      .send({ error: "Не удалось сохранить. Повторите попытку." });
  });
  function transaction<T>(fn: () => T) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function read(id: string, token?: string) {
    const row = db.prepare("SELECT * FROM exchanges WHERE id=?").get(id) as
      Row | undefined;
    if (!row || !token?.startsWith("Bearer ")) throw denied();
    const hash = digest(token.slice(7));
    const role: Role =
      hash === row.a
        ? "A"
        : hash === row.b
          ? "B"
          : (() => {
              throw denied();
            })();
    const versions = db
      .prepare(
        "SELECT author,terms FROM revisions WHERE id=? AND version<=? ORDER BY version DESC LIMIT 2",
      )
      .all(id, row.version) as Revision[];
    const terms: Terms = JSON.parse(versions[0].terms);
    const gifts =
      row.status === "accepted"
        ? (
            db
              .prepare("SELECT * FROM gifts WHERE id=? ORDER BY role")
              .all(id) as Certificate[]
          ).map((g) => publish(terms, g.role, g.public_id, g.code))
        : [];
    const result: Exchange = {
      id,
      role,
      version: row.version,
      terms,
      status: row.status,
      author: versions[0].author,
      previous: versions[1] ? JSON.parse(versions[1].terms) : undefined,
      canInvite: role === "A" && !row.answered && row.status === "pending",
      gifts,
    };
    return result;
  }
  app.post("/api/exchanges", (req, reply) => {
    const terms = termsSchema.parse(req.body);
    const id = key(16),
      owner = key(),
      invite = key();
    transaction(() => {
      db.prepare("INSERT INTO exchanges VALUES (?,?,?,1,'pending',0)").run(
        id,
        digest(owner),
        digest(invite),
      );
      db.prepare("INSERT INTO revisions VALUES (?,1,'A',?)").run(
        id,
        JSON.stringify(terms),
      );
    });
    return reply.code(201).send({ id, owner, invite });
  });
  app.get<{ Params: { id: string } }>("/api/exchanges/:id", (req) =>
    read(req.params.id, req.headers.authorization),
  );
  for (const op of ["accept", "decline", "revisions", "invite"]) {
    app.post<{ Params: { id: string } }>("/api/exchanges/:id/" + op, (req) =>
      transaction(() => {
        const { id } = req.params,
          auth = req.headers.authorization;
        const x = read(id, auth);
        const body = (op === "revisions" ? revision : action).parse(req.body);
        if (body.version !== x.version) throw conflict();
        if (x.status === "accepted" && op === "accept") return x;
        if (x.status !== "pending") throw conflict();
        if (op === "invite") {
          if (!x.canInvite) throw denied();
          const invite = key();
          db.prepare("UPDATE exchanges SET b=? WHERE id=?").run(
            digest(invite),
            id,
          );
          return { invite };
        }
        if (x.role === "B")
          db.prepare("UPDATE exchanges SET answered=1 WHERE id=?").run(id);
        if (op === "revisions" && "terms" in body) {
          const terms = JSON.stringify(body.terms);
          if (terms === JSON.stringify(x.terms))
            throw new Failure(400, "Измените хотя бы одно условие.");
          db.prepare("INSERT INTO revisions VALUES (?,?,?,?)").run(
            id,
            x.version + 1,
            x.role,
            terms,
          );
          db.prepare("UPDATE exchanges SET version=version+1 WHERE id=?").run(
            id,
          );
        } else if (op === "decline") {
          db.prepare("UPDATE exchanges SET status='declined' WHERE id=?").run(
            id,
          );
        } else {
          // Author consent is immutable in each revision. Accepted means the opposite role signed it too.
          if (x.role === x.author) throw denied();
          if (
            missing(x.terms).length ||
            validity(x.terms.start, x.terms.zone) === "Завершено"
          )
            throw new Failure(400, "Дополните условия и проверьте дату.");
          db.prepare("UPDATE exchanges SET status='accepted' WHERE id=?").run(
            id,
          );
          for (const r of roles)
            db.prepare("INSERT INTO gifts VALUES (?,?,?,?,?)").run(
              key(18),
              (r === "A" ? "B-A-" : "A-B-") +
                randomBytes(6).toString("hex").toUpperCase(),
              id,
              x.version,
              r,
            );
        }
        return read(id, auth);
      }),
    );
  }
  app.get<{ Params: { publicId: string } }>("/api/gifts/:publicId", (req) => {
    const g = db
      .prepare(
        "SELECT g.*,r.terms FROM gifts g JOIN revisions r ON r.id=g.id AND r.version=g.version WHERE public_id=?",
      )
      .get(req.params.publicId) as (Certificate & Revision) | undefined;
    if (!g) throw new Failure(404, "Сертификат не найден.");
    return publish(JSON.parse(g.terms), g.role, g.public_id, g.code);
  });
  return app;
}
