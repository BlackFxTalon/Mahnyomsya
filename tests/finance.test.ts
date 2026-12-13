import { test, expect } from "vitest";
import { calculate, parse } from "../src/domain/finance.ts";
import { example, exampleCosts } from "../src/data.ts";
const { A, B } = example().terms,
  c = exampleCosts();
const mint = calculate(A, B, c.A)!,
  iris = calculate(B, A, c.B)!;
test("принимающая сторона и встречные выдачи", () => {
  expect(mint).toMatchObject({
    visits: 20,
    n: 250,
    finance: {
      revenue: 5000000,
      margin: 135000,
      gross: 2700000,
      result: 2430000,
      threshold: 2,
      conversion: 80,
      firstProfit: 3,
    },
  });
  expect(iris).toMatchObject({
    visits: 16,
    n: 400,
    finance: {
      revenue: 4800000,
      margin: 120000,
      gross: 1920000,
      result: 1680000,
      threshold: 2,
      conversion: 50,
    },
  });
  expect(calculate(A, { ...B, issued: "50" }, c.A)?.visits).toBe(4);
});
test("скидка вычитается один раз, сравнение не меняет условия", () => {
  const f = calculate(A, B, c.A, "discount")!.finance!;
  expect(f).toMatchObject({
    bonus: 37500,
    margin: 112500,
    revenue: 4250000,
    result: 1980000,
  });
  expect(mint.finance!.result - f.result).toBe(450000);
  expect(A.mode).toBe("gift");
  expect(calculate(A, B, c.A, "none")?.finance?.result).toBe(0);
  expect(
    calculate(A, B, { ...c.A, ticket: "0,10" }, "discount")?.finance?.bonus,
  ).toBe(2);
});
test("лимиты независимы", () => {
  expect(calculate(A, B, { ...c.A, rate: "12" })).toMatchObject({
    potential: 30,
    visits: 25,
    capped: true,
    finance: { result: 3105000 },
  });
  const b = { ...B, limit: "10" };
  expect(calculate(b, A, c.B)?.finance?.result).toBe(960000);
  expect(calculate(A, b, c.A)).toEqual(mint);
});
test("порог и нули", () => {
  for (const [a, b] of [
    [A, { ...B, issued: "0" }],
    [{ ...A, limit: "0" }, B],
  ])
    expect(calculate(a, b, c.A)).toMatchObject({
      visits: 0,
      finance: { result: -270000, reachable: false },
    });
  for (const [rate, result] of [
    ["0.79", -135000],
    ["0.8", 0],
  ] as const)
    expect(calculate(A, B, { ...c.A, rate })?.finance?.result).toBe(result);
  expect(calculate(A, B, { ...c.A, fixed: "0" })?.finance).toMatchObject({
    threshold: 0,
    firstProfit: 1,
  });
  expect(
    calculate(A, B, { ...c.A, fixed: "0", gift: "1500" })?.finance,
  ).toMatchObject({ threshold: null, result: 0 });
  expect(calculate(A, B, { ...c.A, gift: "1550" })?.finance).toMatchObject({
    threshold: null,
    result: -370000,
  });
  expect(calculate(A, B, { ...c.A, gift: "" })?.finance).toBeNull();
  expect(calculate(A, B, { ...c.A, rate: "" })).toBeNull();
});
test("ввод", () => {
  expect(parse("2 500,25")).toBe(250025);
  expect(parse("0")).toBe(0);
  for (const v of ["", "-1", "1e2", "1.999", "1 2", "Infinity"])
    expect(parse(v)).toBeNull();
  expect(parse("100,01", "percent")).toBeNull();
  expect(parse("1,5", "count")).toBeNull();
  expect(calculate(A, B, { ...c.A, fixed: "2700,01" })?.finance).toMatchObject({
    threshold: 3,
    conversion: 120,
  });
});
