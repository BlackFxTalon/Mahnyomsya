import { z } from "zod";
import { parse, rub, pct } from "./finance.ts";
export const roles = ["A", "B"] as const;
export type Role = (typeof roles)[number];
export const other = (r: Role) => (r === "A" ? "B" : "A");
export const zones = [
  "Europe/Kaliningrad",
  "Europe/Moscow",
  "Europe/Samara",
  "Asia/Yekaterinburg",
  "Asia/Omsk",
  "Asia/Novosibirsk",
  "Asia/Irkutsk",
  "Asia/Yakutsk",
  "Asia/Vladivostok",
  "Asia/Magadan",
  "Asia/Kamchatka",
] as const;
const text = z.string().trim().max(160);
const count = text.refine((v) => parse(v, "count") !== null);
const business = z.strictObject({
  name: text,
  niche: text.min(1),
  product: text,
  mode: z.enum(["gift", "discount"]),
  gift: text,
  discount: text.refine((v) => parse(v, "percent") !== null),
  minimum: text.refine((v) => parse(v) !== null),
  issued: count,
  limit: count,
  newOnly: z.boolean(),
  area: text,
  booking: text,
});
export const endDate = (start: string) =>
  new Date(Date.parse(start) + 13 * 86400000).toISOString().slice(0, 10);
export const termsSchema = z
  .strictObject({
    A: business,
    B: business,
    start: z.iso.date().refine((v) => v >= "2000-01-01" && v < "2100-01-01"),
    zone: z.enum(zones),
  })
  .refine((t) => !!t.A.name);
export type Terms = z.infer<typeof termsSchema>;
export type Business = Terms["A"];
export const title = (b: Business) => b.name || b.niche || "Партнёр";
export const bonus = (b: Business) =>
  b.mode === "gift"
    ? b.gift || "Подарок не указан"
    : "Скидка " + pct(parse(b.discount, "percent") ?? 0);
export const condition = (b: Business) =>
  (b.product || "Покупка") +
  " от " +
  rub(parse(b.minimum) ?? 0) +
  (b.newOnly ? " · только новым клиентам" : " · всем клиентам") +
  " · один раз на человека";
export function missing(t: Terms) {
  return roles.flatMap((r) => {
    const b = t[r];
    const fields = [
      !b.name.trim() && "название",
      !b.product.trim() && "продукт",
      !b.area.trim() && "район",
      !b.booking.trim() && "запись",
      !(b.mode === "gift" ? b.gift.trim() : parse(b.discount, "percent")) &&
        "бонус",
      !parse(b.issued, "count") && "выдачи",
      !parse(b.limit, "count") && "лимит",
    ].filter(Boolean);
    return fields.length ? [title(b) + " — " + fields.join(", ")] : [];
  });
}
export function today(zone: string, date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export const validity = (start: string, zone: string, now?: Date) => {
  const day = today(zone, now);
  return day < start
    ? "Скоро"
    : day > endDate(start)
      ? "Завершено"
      : "Действует";
};
export const displayDate = (s: string) => s.split("-").reverse().join(".");
export const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export type Gift = {
  publicId: string;
  code: string;
  issuer: string;
  receiver: string;
  offer: string;
  condition: string;
  area: string;
  booking: string;
  limit: string;
  start: string;
  zone: string;
  status: string;
};
export function publish(
  t: Terms,
  r: Role,
  publicId: string,
  code: string,
): Gift {
  const b = t[r];
  return {
    publicId,
    code,
    issuer: title(t[other(r)]),
    receiver: title(b),
    offer: bonus(b),
    condition: condition(b),
    area: b.area,
    booking: b.booking,
    limit: b.limit,
    start: t.start,
    zone: t.zone,
    status: validity(t.start, t.zone),
  };
}
export type Exchange = {
  id: string;
  version: number;
  role: Role;
  author: Role;
  status: "pending" | "accepted" | "declined";
  terms: Terms;
  previous?: Terms;
  canInvite: boolean;
  gifts: Gift[];
};
