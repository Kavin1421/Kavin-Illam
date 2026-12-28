/**
 * Canara-style home-loan interest: daily accrual on credited (disbursed)
 * principal, 365-day year, half-open [from, due) window (CBS product days).
 * Moratorium = interest-only; after that EMI. Integer paise outputs.
 * Aligned to Canara interest certificate (e.g. Dec-2026 = Rs.18,093.15).
 */

import { formatDateInput } from "@/lib/dates";

export type VarianceStatus = "MATCH" | "SHORTFALL" | "EXCESS" | "UNSET";

export type VarianceResult = {
  expectedAmount: number | null;
  variancePaise: number;
  varianceStatus: VarianceStatus;
};

export type DisbursementCredit = {
  /** Calendar day YYYY-MM-DD (Asia/Kolkata). */
  date: string;
  amountPaise: number;
};

export type RateScheduleEntry = {
  /** Inclusive YYYY-MM-DD. */
  effectiveFrom: string;
  annualRateBps: number;
};

/** Serializable inputs for Record EMI auto-calc (safe for client components). */
export type BankRepaymentAccrualContext = {
  credits: DisbursementCredit[];
  annualRateBps: number | null;
  /** Oldest → newest. When empty/absent, `annualRateBps` is used for the whole window. */
  rateSchedule?: RateScheduleEntry[];
  tenureMonths: number | null;
  dueDay: number;
  moratoriumEnabled: boolean;
  moratoriumStartDate: string | null;
  moratoriumEndDate: string | null;
  expectedOverridePaise: number | null;
};

export type AccrualSegment = {
  fromDate: string;
  toDate: string;
  days: number;
  principalPaise: number;
  /** Rate applied for this segment (bps). */
  annualRateBps: number;
  interestPaise: number;
};

export type PeriodInterestResult = {
  periodStart: string;
  periodEnd: string;
  interestPaise: number;
  segments: AccrualSegment[];
};

export type InstallmentExpectation = {
  dueDate: string;
  periodStart: string;
  periodEnd: string;
  /** Interest-only while due date falls inside an active moratorium window. */
  inMoratorium: boolean;
  interestPaise: number;
  /** Full EMI after moratorium (null while interest-only). */
  emiPaise: number | null;
  /** Amount expected to pay the bank this period. */
  expectedPaise: number;
  segments: AccrualSegment[];
};

/** Compare paid installment to expected amount. */
/** Human-readable working for one accrual segment (UI / PDF). */
export function segmentInterestFormula(
  principalPaise: number,
  annualRateBps: number,
  days: number,
  interestPaise: number,
  currencyPrefix: "₹" | "Rs." = "₹",
): string {
  const principalRupees = (principalPaise / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
  const rate = (annualRateBps / 100).toFixed(2);
  const interestRupees = (interestPaise / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
  return `${currencyPrefix}${principalRupees} × ${rate}% × ${days}/365 = ${currencyPrefix}${interestRupees}`;
}

/** Latest schedule entry with effectiveFrom <= onDate; else the initial rate. */
export function rateBpsOnDay(
  schedule: RateScheduleEntry[],
  onDate: string,
  fallbackBps: number | null | undefined,
): number | null {
  assertYmd(onDate);
  let matched: RateScheduleEntry | null = null;
  let earliest: RateScheduleEntry | null = null;
  for (const entry of schedule) {
    if (
      !earliest ||
      compareYmd(entry.effectiveFrom, earliest.effectiveFrom) < 0
    ) {
      earliest = entry;
    }
    if (compareYmd(entry.effectiveFrom, onDate) <= 0) {
      if (
        !matched ||
        compareYmd(entry.effectiveFrom, matched.effectiveFrom) >= 0
      ) {
        matched = entry;
      }
    }
  }
  if (matched) return matched.annualRateBps;
  // Backdated disbursements use the initial recorded rate, preserving later changes.
  if (earliest) return earliest.annualRateBps;
  if (fallbackBps != null && Number.isInteger(fallbackBps) && fallbackBps > 0) {
    return fallbackBps;
  }
  return null;
}

export function normalizeRateSchedule(
  schedule: RateScheduleEntry[] | null | undefined,
  fallbackBps: number | null | undefined,
): RateScheduleEntry[] {
  const cleaned = (schedule ?? [])
    .filter(
      (row) =>
        /^\d{4}-\d{2}-\d{2}$/.test(row.effectiveFrom) &&
        Number.isInteger(row.annualRateBps) &&
        row.annualRateBps > 0,
    )
    .sort((a, b) => compareYmd(a.effectiveFrom, b.effectiveFrom));
  if (cleaned.length > 0) return cleaned;
  if (
    fallbackBps != null &&
    Number.isInteger(fallbackBps) &&
    fallbackBps > 0
  ) {
    return [{ effectiveFrom: "1970-01-01", annualRateBps: fallbackBps }];
  }
  return [];
}

export function classifyVariance(
  paidPaise: number,
  expectedPaise: number | null | undefined,
): VarianceResult {
  if (
    expectedPaise == null ||
    !Number.isInteger(expectedPaise) ||
    expectedPaise <= 0
  ) {
    return {
      expectedAmount: null,
      variancePaise: 0,
      varianceStatus: "UNSET",
    };
  }

  const variancePaise = paidPaise - expectedPaise;
  let varianceStatus: VarianceStatus;
  if (variancePaise === 0) varianceStatus = "MATCH";
  else if (variancePaise < 0) varianceStatus = "SHORTFALL";
  else varianceStatus = "EXCESS";

  return {
    expectedAmount: expectedPaise,
    variancePaise,
    varianceStatus,
  };
}

/** Manager-facing one-liner for WhatsApp / branch discussion. */
export function varianceTalkingPoint(
  status: VarianceStatus,
  paidPaise: number,
  expectedPaise: number | null | undefined,
  variancePaise: number,
  currencyPrefix: "₹" | "Rs." = "Rs.",
): string {
  const fmt = (paise: number) =>
    `${currencyPrefix}${(paise / 100).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  if (status === "UNSET" || expectedPaise == null) {
    return `Paid ${fmt(paidPaise)}. No auto-computed expected installment was available for comparison.`;
  }
  if (status === "MATCH") {
    return `Paid ${fmt(paidPaise)}, equal to the auto-computed installment ${fmt(expectedPaise)} — reconciled.`;
  }
  if (status === "SHORTFALL") {
    return `Paid ${fmt(paidPaise)} against auto-computed ${fmt(expectedPaise)} — shortfall ${fmt(Math.abs(variancePaise))} still open for remittance or bank clarification.`;
  }
  return `Paid ${fmt(paidPaise)} against auto-computed ${fmt(expectedPaise)} — excess ${fmt(Math.abs(variancePaise))} may be advance interest / principal pending bank confirmation.`;
}

export function varianceStatusLabel(status: VarianceStatus): string {
  switch (status) {
    case "MATCH":
      return "Matched";
    case "SHORTFALL":
      return "Shortfall";
    case "EXCESS":
      return "Excess";
    default:
      return "Uncompared";
  }
}

/** Compare paid / our expected / bank demand for manager discussion. */
export function bankDemandTalkingPoint(params: {
  paidPaise: number | null;
  expectedPaise: number;
  bankDemandPaise: number | null;
  currencyPrefix?: "₹" | "Rs.";
}): string | null {
  const { paidPaise, expectedPaise, bankDemandPaise } = params;
  const prefix = params.currencyPrefix ?? "Rs.";
  const fmt = (paise: number) =>
    `${prefix}${(paise / 100).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;
  if (bankDemandPaise == null || bankDemandPaise <= 0) return null;
  const vsExpected = bankDemandPaise - expectedPaise;
  const parts = [
    `Bank demand advice ${fmt(bankDemandPaise)} vs our auto-computed ${fmt(expectedPaise)}`,
  ];
  if (vsExpected === 0) {
    parts.push("— demand matches our computation");
  } else if (vsExpected > 0) {
    parts.push(`— bank is higher by ${fmt(vsExpected)}`);
  } else {
    parts.push(`— bank is lower by ${fmt(Math.abs(vsExpected))}`);
  }
  if (paidPaise != null) {
    const vsPaid = paidPaise - bankDemandPaise;
    if (vsPaid === 0) parts.push("; remittance matches bank demand");
    else if (vsPaid > 0)
      parts.push(`; paid ${fmt(vsPaid)} above bank demand`);
    else parts.push(`; paid ${fmt(Math.abs(vsPaid))} below bank demand`);
  }
  return parts.join("");
}

/**
 * Standard reducing-balance EMI (post-moratorium).
 * P × r × (1+r)^n / ((1+r)^n − 1), rounded to nearest rupee.
 */
export function suggestEmiPaise(params: {
  principalPaise: number;
  annualRateBps: number | null | undefined;
  tenureMonths: number | null | undefined;
}): number | null {
  const { principalPaise, annualRateBps, tenureMonths } = params;
  if (
    !Number.isInteger(principalPaise) ||
    principalPaise <= 0 ||
    annualRateBps == null ||
    !Number.isInteger(annualRateBps) ||
    annualRateBps <= 0 ||
    tenureMonths == null ||
    !Number.isInteger(tenureMonths) ||
    tenureMonths <= 0
  ) {
    return null;
  }

  const monthlyRate = annualRateBps / 120_000;
  if (monthlyRate <= 0) return null;

  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  if (!Number.isFinite(factor) || factor <= 1) return null;

  const emiRupees =
    (principalPaise / 100) * ((monthlyRate * factor) / (factor - 1));
  if (!Number.isFinite(emiRupees) || emiRupees <= 0) return null;

  return Math.round(emiRupees) * 100;
}

function assertYmd(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Invalid calendar date: ${value}`);
  }
  return value;
}

/** Parse YYYY-MM-DD as a UTC noon anchor (calendar-safe). */
function ymdToUtcDate(ymd: string): Date {
  const [y, m, d] = assertYmd(ymd).split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
}

function utcDateToYmd(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addCalendarDays(ymd: string, days: number): string {
  const date = ymdToUtcDate(ymd);
  date.setUTCDate(date.getUTCDate() + days);
  return utcDateToYmd(date);
}

export function compareYmd(a: string, b: string): number {
  return assertYmd(a).localeCompare(assertYmd(b));
}

export function daysInclusive(fromYmd: string, toYmd: string): number {
  if (compareYmd(fromYmd, toYmd) > 0) return 0;
  const from = ymdToUtcDate(fromYmd).getTime();
  const to = ymdToUtcDate(toYmd).getTime();
  return Math.floor((to - from) / 86_400_000) + 1;
}

/**
 * Canara CBS product style: days from `fromYmd` inclusive to `toYmd` exclusive.
 * Example: 12 Nov → 13 Nov = 1 day; 5 Dec → 12 Dec = 7 days.
 */
export function daysExclusiveEnd(fromYmd: string, toYmd: string): number {
  if (compareYmd(fromYmd, toYmd) >= 0) return 0;
  const from = ymdToUtcDate(fromYmd).getTime();
  const to = ymdToUtcDate(toYmd).getTime();
  return Math.floor((to - from) / 86_400_000);
}

export function kolkataYmd(value: Date | string = new Date()): string {
  return formatDateInput(value);
}

/** Outstanding credited principal as of a calendar day (inclusive). */
export function principalOutstandingOnDay(
  credits: DisbursementCredit[],
  onDate: string,
): number {
  assertYmd(onDate);
  let total = 0;
  for (const credit of credits) {
    if (compareYmd(credit.date, onDate) <= 0) {
      total += credit.amountPaise;
    }
  }
  return total;
}

/**
 * Accrue interest day-by-day on credited principal (365-day year).
 * Window is half-open [fromDate, toDate) — Canara CBS style (toDate exclusive),
 * so a due date of the 12th accrues through the 11th.
 * Interest for calendar day D uses principal outstanding on D
 * (credits dated D count that day). Segments split on principal or rate changes;
 * segment `toDate` is the last inclusive day charged.
 */
export function accrueInterestPaise(params: {
  credits: DisbursementCredit[];
  annualRateBps: number;
  fromDate: string;
  /** Exclusive end (typically the EMI due date). */
  toDate: string;
  rateSchedule?: RateScheduleEntry[] | null;
}): PeriodInterestResult {
  const { credits, annualRateBps, fromDate, toDate } = params;
  assertYmd(fromDate);
  assertYmd(toDate);
  const schedule = normalizeRateSchedule(params.rateSchedule, annualRateBps);

  if (
    schedule.length === 0 ||
    compareYmd(fromDate, toDate) >= 0
  ) {
    return {
      periodStart: fromDate,
      periodEnd: toDate,
      interestPaise: 0,
      segments: [],
    };
  }

  type OpenSeg = {
    fromDate: string;
    toDate: string;
    days: number;
    principalPaise: number;
    annualRateBps: number;
    interestExact: number;
  };
  const open: OpenSeg[] = [];
  let cursor = fromDate;
  let interestExact = 0;

  while (compareYmd(cursor, toDate) < 0) {
    const principal = principalOutstandingOnDay(credits, cursor);
    const dayRate = rateBpsOnDay(schedule, cursor, annualRateBps);
    if (principal > 0 && dayRate != null && dayRate > 0) {
      const daily = (principal * dayRate) / (10_000 * 365);
      interestExact += daily;
      const last = open[open.length - 1];
      if (
        last &&
        last.principalPaise === principal &&
        last.annualRateBps === dayRate
      ) {
        last.toDate = cursor;
        last.days += 1;
        last.interestExact += daily;
      } else {
        open.push({
          fromDate: cursor,
          toDate: cursor,
          days: 1,
          principalPaise: principal,
          annualRateBps: dayRate,
          interestExact: daily,
        });
      }
    }
    cursor = addCalendarDays(cursor, 1);
  }

  const interestPaise = Math.round(interestExact);
  const segments: AccrualSegment[] = [];
  let assigned = 0;
  for (let i = 0; i < open.length; i += 1) {
    const seg = open[i]!;
    const rounded =
      i === open.length - 1
        ? interestPaise - assigned
        : Math.round(seg.interestExact);
    assigned += rounded;
    segments.push({
      fromDate: seg.fromDate,
      toDate: seg.toDate,
      days: seg.days,
      principalPaise: seg.principalPaise,
      annualRateBps: seg.annualRateBps,
      interestPaise: rounded,
    });
  }

  return {
    periodStart: fromDate,
    periodEnd: toDate,
    interestPaise,
    segments,
  };
}

export function dueDateForPeriod(
  year: number,
  month: number,
  dueDay: number,
): string {
  const day = Math.min(28, Math.max(1, dueDay));
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function previousDueDate(dueYmd: string, dueDay: number): string {
  const [y, m] = assertYmd(dueYmd).split("-").map(Number);
  let year = y!;
  let month = m! - 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return dueDateForPeriod(year, month, dueDay);
}

export function isDateInMoratorium(params: {
  onDate: string;
  enabled: boolean;
  startDate?: string | null;
  endDate?: string | null;
}): boolean {
  if (!params.enabled) return false;
  const start = params.startDate?.trim();
  const end = params.endDate?.trim();
  if (!start || !end) return false;
  return (
    compareYmd(params.onDate, start) >= 0 && compareYmd(params.onDate, end) <= 0
  );
}

/**
 * Billing window for a due date (Canara-style):
 * - starts at first credit date for the first installment, else previous due date
 * - periodEnd is the due date; accrual uses [periodStart, periodEnd) so consecutive
 *   installments cover every day exactly once
 */
export function billingWindow(params: {
  dueDate: string;
  dueDay: number;
  credits: DisbursementCredit[];
}): { periodStart: string; periodEnd: string } | null {
  const { dueDate, dueDay, credits } = params;
  if (credits.length === 0) return null;

  const firstCredit = [...credits].sort((a, b) =>
    compareYmd(a.date, b.date),
  )[0]!.date;
  if (compareYmd(dueDate, firstCredit) < 0) return null;

  const prevDue = previousDueDate(dueDate, dueDay);
  const periodStart =
    compareYmd(prevDue, firstCredit) > 0 ? prevDue : firstCredit;

  if (compareYmd(periodStart, dueDate) >= 0) return null;
  return { periodStart, periodEnd: dueDate };
}

export function computeInstallmentExpectation(params: {
  credits: DisbursementCredit[];
  annualRateBps: number | null | undefined;
  rateSchedule?: RateScheduleEntry[] | null;
  tenureMonths: number | null | undefined;
  dueDate: string;
  dueDay: number;
  moratoriumEnabled: boolean;
  moratoriumStartDate?: string | null;
  moratoriumEndDate?: string | null;
}): InstallmentExpectation | null {
  const schedule = normalizeRateSchedule(
    params.rateSchedule,
    params.annualRateBps,
  );
  const rateOnDue = rateBpsOnDay(
    schedule,
    params.dueDate,
    params.annualRateBps,
  );
  if (rateOnDue == null || rateOnDue <= 0) return null;

  const window = billingWindow({
    dueDate: params.dueDate,
    dueDay: params.dueDay,
    credits: params.credits,
  });
  if (!window) return null;

  const accrued = accrueInterestPaise({
    credits: params.credits,
    annualRateBps: rateOnDue,
    rateSchedule: schedule,
    fromDate: window.periodStart,
    toDate: window.periodEnd,
  });

  const inMoratorium = isDateInMoratorium({
    onDate: params.dueDate,
    enabled: params.moratoriumEnabled,
    startDate: params.moratoriumStartDate,
    endDate: params.moratoriumEndDate,
  });

  const outstanding = principalOutstandingOnDay(
    params.credits,
    params.dueDate,
  );

  if (inMoratorium) {
    return {
      dueDate: params.dueDate,
      periodStart: window.periodStart,
      periodEnd: window.periodEnd,
      inMoratorium: true,
      interestPaise: accrued.interestPaise,
      emiPaise: null,
      expectedPaise: accrued.interestPaise,
      segments: accrued.segments,
    };
  }

  const emiPaise = suggestEmiPaise({
    principalPaise: outstanding,
    annualRateBps: rateOnDue,
    tenureMonths: params.tenureMonths,
  });

  return {
    dueDate: params.dueDate,
    periodStart: window.periodStart,
    periodEnd: window.periodEnd,
    inMoratorium: false,
    interestPaise: accrued.interestPaise,
    emiPaise,
    expectedPaise: emiPaise ?? accrued.interestPaise,
    segments: accrued.segments,
  };
}
