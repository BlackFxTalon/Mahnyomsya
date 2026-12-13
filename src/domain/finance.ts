export type Costs = {
  ticket: string;
  variable: string;
  gift: string;
  fixed: string;
  rate: string;
};
export type Mode = "gift" | "discount" | "none";
export const emptyCosts = (): Costs => ({
  ticket: "",
  variable: "",
  gift: "",
  fixed: "",
  rate: "",
});

// Upper bounds keep all products exact within Number.MAX_SAFE_INTEGER.
export function parse(
  value: string,
  kind: "money" | "percent" | "count" = "money",
): number | null {
  const s = value.trim().replace(",", ".");
  const integer = kind === "count";
  if (
    !/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:\.\d{1,2})?$/.test(s) ||
    (integer && s.includes("."))
  )
    return null;
  const [whole, fraction = ""] = s.replace(/\s/g, "").split(".");
  const n = integer
    ? Number(whole)
    : Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return n <= (integer ? 1_000_000 : kind === "percent" ? 10000 : 1_000_000_000)
    ? n
    : null;
}
const format = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
export const rub = (n: number) => format.format(n / 100) + " ₽";
export const pct = (n: number) => format.format(n / 100) + "%";

type Input = { issued: string; limit: string; mode: Mode; discount: string };
export function calculate(
  receiver: Input,
  partner: Pick<Input, "issued">,
  costs: Costs,
  mode = receiver.mode,
  discount = receiver.discount,
) {
  const n = parse(partner.issued, "count"),
    limit = parse(receiver.limit, "count"),
    rate = parse(costs.rate, "percent");
  if (n === null || limit === null || (rate === null && mode !== "none"))
    return null;
  const potential = mode === "none" ? 0 : Math.floor((n * rate!) / 10000);
  const visits = Math.min(potential, limit);
  const volume = {
    n,
    limit,
    visits,
    potential,
    capped: mode !== "none" && visits === limit,
  };
  if (mode === "none")
    return {
      ...volume,
      finance: {
        ticket: 0,
        variable: 0,
        fixed: 0,
        bonus: 0,
        margin: 0,
        revenue: 0,
        gross: 0,
        result: 0,
        threshold: null,
        firstProfit: null,
        conversion: null,
        reachable: false,
      },
    };
  const ticket = parse(costs.ticket),
    variable = parse(costs.variable),
    fixed = parse(costs.fixed),
    bp = parse(discount, "percent");
  const bonus =
    mode === "gift"
      ? parse(costs.gift)
      : ticket === null || bp === null
        ? null
        : Math.round((ticket * bp) / 10000);
  if (ticket === null || variable === null || fixed === null || bonus === null)
    return { ...volume, finance: null };
  const margin = ticket - variable - bonus;
  const gross = visits * margin;
  const threshold = margin > 0 ? Math.ceil(fixed / margin) : null;
  return {
    ...volume,
    finance: {
      ticket,
      variable,
      fixed,
      bonus,
      margin,
      gross,
      result: gross - fixed,
      revenue: visits * (ticket - (mode === "discount" ? bonus : 0)),
      threshold,
      firstProfit: margin > 0 ? Math.floor(fixed / margin) + 1 : null,
      conversion:
        threshold !== null && n ? Math.ceil((threshold * 10000) / n) : null,
      reachable: threshold !== null && threshold <= Math.min(limit, n),
    },
  };
}
export type Forecast = NonNullable<ReturnType<typeof calculate>>;
