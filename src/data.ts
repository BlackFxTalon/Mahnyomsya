import {
  today,
  type Business,
  type Terms,
  type Exchange,
  publish,
  roles,
} from "./domain/terms.ts";
import type { Costs } from "./domain/finance.ts";
export const presets = [
  [
    ["Маникюр", "Маникюр с покрытием", "SPA-уход к первому маникюру", "2500"],
    ["Цветы", "Букет", "Доставка первого букета в районе", "3000"],
  ],
  [
    ["Фитнес", "Абонемент", "Вводная тренировка", "0"],
    [
      "Массаж",
      "Сеанс массажа",
      "Дополнительные 10 минут в непиковые часы",
      "0",
    ],
  ],
  [
    ["Фотограф", "Фотосъёмка", "Три дополнительных кадра в обработке", "0"],
    ["Визажист", "Макияж", "Пробный подбор оттенков", "0"],
  ],
];
export function business([
  niche = "",
  product = "",
  gift = "",
  minimum = "0",
]: string[] = []): Business {
  return {
    name: "",
    niche,
    product,
    gift,
    minimum,
    mode: "gift",
    discount: "15",
    issued: "",
    limit: "",
    newOnly: true,
    area: "",
    booking: "",
  };
}
export function blank(): Terms {
  return {
    A: business(),
    B: business(),
    start: today("Europe/Moscow", new Date(Date.now() + 86400000)),
    zone: "Europe/Moscow",
  };
}
export function example(): Exchange {
  const terms = blank();
  terms.A = {
    ...business(presets[0][0]),
    name: "Мята",
    issued: "400",
    limit: "25",
    area: "Центральный район",
    booking: "У администратора студии",
  };
  terms.B = {
    ...business(presets[0][1]),
    name: "Ирис",
    issued: "250",
    limit: "20",
    area: "Центральный район",
    booking: "При заказе в мастерской",
  };
  return {
    id: "demo",
    version: 1,
    terms,
    status: "pending",
    author: "A",
    role: "A",
    canInvite: false,
    gifts: [],
  };
}
export const demoGifts = (t: Terms) =>
  roles.map((r) => publish(t, r, "demo-" + r, "ДЕМО-" + r));
export function exampleCosts(): Record<"A" | "B", Costs> {
  return {
    A: {
      ticket: "2500",
      variable: "1000",
      gift: "150",
      fixed: "2700",
      rate: "8",
    },
    B: {
      ticket: "3000",
      variable: "1500",
      gift: "300",
      fixed: "2400",
      rate: "4",
    },
  };
}
