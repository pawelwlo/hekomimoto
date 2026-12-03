export type AnalyticsPreset =
  | "today"
  | "last7"
  | "last30"
  | "last90"
  | "thisMonth"
  | "lastMonth"
  | "custom";

export type DateRange = {
  from: string;
  to: string;
  preset: AnalyticsPreset;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function formatYmd(d: Date) {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function parseYmd(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function daysInclusive(from: Date, to: Date) {
  return Math.floor((to.getTime() - from.getTime()) / 86_400_000) + 1;
}

export function resolveDateRange(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}): DateRange {
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const preset = (input.preset || "last30") as AnalyticsPreset;

  if (preset === "custom") {
    const from = parseYmd(input.from || "");
    const to = parseYmd(input.to || "");
    if (!from || !to || from > to) {
      throw new Error("Invalid custom date range.");
    }
    return { preset, from: formatYmd(from), to: formatYmd(to) };
  }

  if (preset === "today") {
    const ymd = formatYmd(today);
    return { preset, from: ymd, to: ymd };
  }

  if (preset === "thisMonth") {
    const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    return { preset, from: formatYmd(from), to: formatYmd(today) };
  }

  if (preset === "lastMonth") {
    const from = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1),
    );
    const to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
    return { preset, from: formatYmd(from), to: formatYmd(to) };
  }

  const lookback =
    preset === "last7" ? 6 : preset === "last90" ? 89 : 29;
  const from = new Date(today);
  from.setUTCDate(from.getUTCDate() - lookback);
  return {
    preset: preset === "last7" || preset === "last90" ? preset : "last30",
    from: formatYmd(from),
    to: formatYmd(today),
  };
}

export function previousPeriod(range: DateRange): { from: string; to: string } {
  const from = parseYmd(range.from)!;
  const to = parseYmd(range.to)!;
  const length = daysInclusive(from, to);
  const prevTo = new Date(from);
  prevTo.setUTCDate(prevTo.getUTCDate() - 1);
  const prevFrom = new Date(prevTo);
  prevFrom.setUTCDate(prevFrom.getUTCDate() - (length - 1));
  return { from: formatYmd(prevFrom), to: formatYmd(prevTo) };
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) {
    if (current === 0) return 0;
    return 100;
  }
  return ((current - previous) / previous) * 100;
}
