import type { Forecast } from "../domain/finance.ts";
import type { Role } from "../domain/terms.ts";
export const duration = 20000;
export const dayAt = (ms: number) =>
  Math.max(1, Math.ceil((ms * 14) / duration - 1e-10));
export const dayEnd = (day: number) => (day * duration) / 14;
export const advance = (ms: number, elapsed: number, speed: number) =>
  Math.min(duration, ms + Math.max(0, elapsed) * speed);
const phases = ["issue", "visit", "check", "pay"] as const;
export type Moment = {
  id: string;
  group: string;
  role: Role;
  at: number;
  phase: (typeof phases)[number];
  number: number;
  size: number;
  accepted: boolean;
};
export function schedule(role: Role, f?: Forecast | null) {
  const events: Moment[] = [];
  if (!f) return events;
  // Split the bucket at the capacity boundary so no group is partially charged.
  const step = Math.ceil(f.potential / 140);
  for (let index = 0; index < f.potential;) {
    const accepted = index < f.limit;
    const end = Math.min(index + step, accepted ? f.limit : f.potential);
    const group = role + "-" + (index + 1);
    const jitter =
      (((index * 47 + (role === "B" ? 71 : 13)) % 97) / 97 - 0.5) * 0.24;
    const payment =
      850 + (((index + end) / 2 + jitter) / f.potential) * (duration - 950);
    phases.forEach((phase, i) =>
      events.push({
        id: group + "-" + phase,
        group,
        role,
        phase,
        at: payment - [840, 240, 100, 0][i],
        number: index + 1,
        size: end - index,
        accepted,
      }),
    );
    index = end;
  }
  return events.sort((a, b) => a.at - b.at || a.number - b.number);
}
export function snapshot(events: Moment[], ms: number, f?: Forecast | null) {
  let paid = 0,
    last: Moment | undefined,
    next: Moment | undefined;
  for (const e of events) {
    if (!e.accepted || e.phase !== "pay") continue;
    if (e.at > ms) {
      next = e;
      break;
    }
    paid += e.size;
    last = e;
  }
  const result = f?.finance ? paid * f.finance.margin - f.finance.fixed : null;
  return { paid, result, last, next };
}
