/**
 * Canara-style home-loan interest: daily accrual on credited (disbursed)
 * principal, 365-day year. Moratorium = interest-only; after that EMI.
 * Integer paise outputs.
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

/** Serializable inputs for Record EMI auto-calc (safe for client components). */
export type BankRepaymentAccrualContext = {
  credits: DisbursementCredit[];
  annualRateBps: number | null;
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
 * Interest for calendar day D uses principal outstanding at end of D
 * (credits dated D count that day).
 */
export function accrueInterestPaise(params: {
  credits: DisbursementCredit[];
  annualRateBps: number;
  fromDate: string;
  toDate: string;
}): PeriodInterestResult {
  const { credits, annualRateBps, fromDate, toDate } = params;
  assertYmd(fromDate);
  assertYmd(toDate);

  if (
    !Number.isInteger(annualRateBps) ||
    annualRateBps <= 0 ||
    compareYmd(fromDate, toDate) > 0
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
    interestExact: number;
  };
  const open: OpenSeg[] = [];
  let cursor = fromDate;
  let interestExact = 0;

  while (compareYmd(cursor, toDate) <= 0) {
    const principal = principalOutstandingOnDay(credits, cursor);
    if (principal > 0) {
      const daily = (principal * annualRateBps) / (10_000 * 365);
      interestExact += daily;
      const last = open[open.length - 1];
      if (last && last.principalPaise === principal) {
        last.toDate = cursor;
        last.days += 1;
        last.interestExact += daily;
      } else {
        open.push({
          fromDate: cursor,
          toDate: cursor,
          days: 1,
          principalPaise: principal,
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
    compareYmd(params.onDate, start) >= 0 &&
    compareYmd(params.onDate, end) <= 0
  );
}

/**
 * Billing window for a due date:
 * - starts at first credit date for the first installment, else day after previous due
 * - ends on the due date (inclusive)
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
  const afterPrev = addCalendarDays(prevDue, 1);
  const periodStart =
    compareYmd(afterPrev, firstCredit) > 0 ? afterPrev : firstCredit;

  if (compareYmd(periodStart, dueDate) > 0) return null;
  return { periodStart, periodEnd: dueDate };
}

export function computeInstallmentExpectation(params: {
  credits: DisbursementCredit[];
  annualRateBps: number | null | undefined;
  tenureMonths: number | null | undefined;
  dueDate: string;
  dueDay: number;
  moratoriumEnabled: boolean;
  moratoriumStartDate?: string | null;
  moratoriumEndDate?: string | null;
}): InstallmentExpectation | null {
  const rate = params.annualRateBps;
  if (rate == null || !Number.isInteger(rate) || rate <= 0) return null;

  const window = billingWindow({
    dueDate: params.dueDate,
    dueDay: params.dueDay,
    credits: params.credits,
  });
  if (!window) return null;

  const accrued = accrueInterestPaise({
    credits: params.credits,
    annualRateBps: rate,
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
    annualRateBps: rate,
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
