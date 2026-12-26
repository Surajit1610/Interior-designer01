import { dateInput } from "./input";
import { indiaInput } from "./time";

export const dayMs = 86_400_000;
export const maxReportDays = 366;

export function indiaDayStart(day: string) {
  return new Date(day + "T00:00:00+05:30");
}

export function shiftDay(day: string, days: number) {
  return new Date(Date.parse(day) + days * dayMs).toISOString().slice(0, 10);
}

export function reportRange(rawFrom?: string, rawTo?: string) {
  const from = rawFrom || undefined;
  const to = rawTo || undefined;
  if ((from && !dateInput.safeParse(from).success) || (to && !dateInput.safeParse(to).success)) {
    return { error: "Enter valid start and end dates." } as const;
  }
  const end = to ?? (from ? shiftDay(from, maxReportDays - 1) : undefined);
  const start = from ?? (end ? shiftDay(end, 1 - maxReportDays) : undefined);
  if (!start || !end) return {};
  const startAt = indiaDayStart(start);
  const endAt = indiaDayStart(shiftDay(end, 1));
  const days = (endAt.getTime() - startAt.getTime()) / dayMs;
  if (days < 1 || days > maxReportDays) {
    return { error: "Choose a date range of 1 to 366 days." } as const;
  }
  return { from: start, to: end, startAt, endAt, days };
}

export function overviewRange(from: string | undefined, to: string | undefined, now: Date) {
  const today = indiaInput(now).slice(0, 10);
  return reportRange(from || shiftDay(to && dateInput.safeParse(to).success ? to : today, -29), to || today);
}
