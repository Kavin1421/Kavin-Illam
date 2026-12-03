import { formatDateInput } from "@/lib/dates";

export type MonthStatus = "PAID" | "DUE" | "MISSED" | "UPCOMING";

export type ScheduleMonth = {
  year: number;
  month: number;
  status: MonthStatus;
  dueDateLabel: string;
  repaymentId?: string;
};

function kolkataParts(now = new Date()): { year: number; month: number; day: number } {
  const iso = formatDateInput(now); // YYYY-MM-DD in Asia/Kolkata
  const [y, m, d] = iso.split("-").map((part) => Number.parseInt(part, 10));
  return { year: y!, month: m!, day: d! };
}

function clampDueDay(dueDay: number): number {
  return Math.min(28, Math.max(1, dueDay));
}

function periodKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function comparePeriod(
  a: { year: number; month: number },
  b: { year: number; month: number },
): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/**
 * Build EMI month statuses from schedule start through current month (+1 upcoming).
 */
export function buildEmiScheduleGrid(params: {
  startYear: number;
  startMonth: number;
  dueDay: number;
  paidPeriods: Map<string, string>;
  now?: Date;
}): ScheduleMonth[] {
  const nowParts = kolkataParts(params.now);
  const dueDay = clampDueDay(params.dueDay);
  const start = { year: params.startYear, month: params.startMonth };
  const endExclusive = (() => {
    let year = nowParts.year;
    let month = nowParts.month + 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    return { year, month };
  })();

  const months: ScheduleMonth[] = [];
  let cursor = { ...start };

  // Cap runaway grids (e.g. bad start year).
  let guard = 0;
  while (comparePeriod(cursor, endExclusive) <= 0 && guard < 240) {
    guard += 1;
    const key = periodKey(cursor.year, cursor.month);
    const repaymentId = params.paidPeriods.get(key);
    const dueDateLabel = `${String(dueDay).padStart(2, "0")}/${String(cursor.month).padStart(2, "0")}/${cursor.year}`;

    let status: MonthStatus;
    if (repaymentId) {
      status = "PAID";
    } else if (comparePeriod(cursor, nowParts) > 0) {
      status = "UPCOMING";
    } else if (
      cursor.year === nowParts.year &&
      cursor.month === nowParts.month
    ) {
      status = nowParts.day > dueDay ? "MISSED" : "DUE";
    } else {
      status = "MISSED";
    }

    months.push({
      year: cursor.year,
      month: cursor.month,
      status,
      dueDateLabel,
      repaymentId,
    });

    cursor =
      cursor.month === 12
        ? { year: cursor.year + 1, month: 1 }
        : { year: cursor.year, month: cursor.month + 1 };
  }

  return months;
}

export function currentPeriod(now = new Date()): {
  year: number;
  month: number;
} {
  const parts = kolkataParts(now);
  return { year: parts.year, month: parts.month };
}
