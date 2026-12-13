import { test, expect } from "vitest";
import { example, exampleCosts } from "../src/data.ts";
import { calculate } from "../src/domain/finance.ts";
import {
  advance,
  dayAt,
  dayEnd,
  schedule,
  snapshot,
} from "../src/game/timeline.ts";
const { A, B } = example().terms,
  c = exampleCosts();
const a = calculate(A, B, c.A),
  b = calculate(B, A, c.B);
const left = schedule("A", a),
  right = schedule("B", b);
test.each([1, 2, 5])("перемотка, редкие кадры, повтор ×%i", (speed) => {
  for (let repeat = 0; repeat < 5; repeat++) {
    let ms = 0;
    for (const day of [7, 12, 3, 7]) {
      ms = dayEnd(day);
      expect(dayAt(ms)).toBe(day);
      snapshot(left, ms, a);
    }
    ms = advance(ms, 10000 / speed, speed);
    const m = snapshot(left, ms, a),
      i = snapshot(right, ms, b);
    expect([m.paid, i.paid, m.result! + i.result!]).toEqual([20, 16, 4110000]);
  }
  expect(schedule("A", calculate(A, B, c.A, "discount"))).toEqual(left);
});
test("порядок, предел и группировка", () => {
  const f = calculate(
    { ...A, limit: "101" },
    { issued: "1000000" },
    { ...c.A, rate: "100" },
  );
  const events = schedule("A", f);
  expect(events.length).toBeLessThan(570);
  expect(events.every((e, i) => !i || e.at >= events[i - 1].at)).toBe(true);
  expect(snapshot(events, 20000, f).paid).toBe(101);
  expect(
    snapshot(schedule("A", calculate(A, B, c.A, "none")), 20000).paid,
  ).toBe(0);
  expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
});
