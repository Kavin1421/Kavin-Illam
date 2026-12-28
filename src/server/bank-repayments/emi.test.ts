import { describe, expect, it } from "vitest";

import {
  accrueInterestPaise,
  classifyVariance,
  computeInstallmentExpectation,
  daysExclusiveEnd,
  daysInclusive,
  suggestEmiPaise,
  varianceTalkingPoint,
} from "./emi";

/** Matches Canara interest certificate for Dec 2026 EMI. */
const credits = [
  { date: "2026-11-12", amountPaise: 25_00_000_00 },
  { date: "2026-11-30", amountPaise: 10_00_000_00 },
];

const canaraRateSchedule = [
  { effectiveFrom: "2026-11-12", annualRateBps: 745 },
  { effectiveFrom: "2026-12-05", annualRateBps: 795 },
];

describe("daily interest accrual (365-day, Canara exclusive end)", () => {
  it("counts exclusive-end calendar days like CBS", () => {
    expect(daysExclusiveEnd("2026-11-12", "2026-11-13")).toBe(1);
    expect(daysExclusiveEnd("2026-11-13", "2026-11-30")).toBe(17);
    expect(daysExclusiveEnd("2026-11-30", "2026-12-05")).toBe(5);
    expect(daysExclusiveEnd("2026-12-05", "2026-12-12")).toBe(7);
    expect(daysInclusive("2026-11-16", "2026-11-29")).toBe(14);
  });

  it("reproduces Canara interest certificate total Rs.18,093.15", () => {
    const result = accrueInterestPaise({
      credits,
      annualRateBps: 795,
      rateSchedule: canaraRateSchedule,
      fromDate: "2026-11-12",
      toDate: "2026-12-12",
    });

    expect(result.segments).toHaveLength(3);
    expect(result.segments[0]).toMatchObject({
      fromDate: "2026-11-12",
      toDate: "2026-11-29",
      days: 18,
      principalPaise: 25_00_000_00,
      annualRateBps: 745,
    });
    expect(result.segments[1]).toMatchObject({
      fromDate: "2026-11-30",
      toDate: "2026-12-04",
      days: 5,
      principalPaise: 35_00_000_00,
      annualRateBps: 745,
    });
    expect(result.segments[2]).toMatchObject({
      fromDate: "2026-12-05",
      toDate: "2026-12-11",
      days: 7,
      principalPaise: 35_00_000_00,
      annualRateBps: 795,
    });

    // Bank rows: 510.27 + 8674.66 + 3571.92 + 5336.30 = 18093.15
    const expectedExact =
      (25_00_000_00 * 745 * 1) / (10_000 * 365) +
      (25_00_000_00 * 745 * 17) / (10_000 * 365) +
      (35_00_000_00 * 745 * 5) / (10_000 * 365) +
      (35_00_000_00 * 795 * 7) / (10_000 * 365);
    expect(result.interestPaise).toBe(Math.round(expectedExact));
    expect(result.interestPaise).toBe(18_09_315);
  });

  it("returns interest-only expectation during moratorium", () => {
    const installment = computeInstallmentExpectation({
      credits,
      annualRateBps: 795,
      rateSchedule: canaraRateSchedule,
      tenureMonths: 360,
      dueDate: "2026-12-12",
      dueDay: 12,
      moratoriumEnabled: true,
      moratoriumStartDate: "2026-11-12",
      moratoriumEndDate: "2027-12-11",
    });

    expect(installment).not.toBeNull();
    expect(installment!.inMoratorium).toBe(true);
    expect(installment!.periodStart).toBe("2026-11-12");
    expect(installment!.periodEnd).toBe("2026-12-12");
    expect(installment!.expectedPaise).toBe(18_09_315);
    expect(installment!.emiPaise).toBeNull();
  });

  it("starts future installments on the previous due date", () => {
    const installment = computeInstallmentExpectation({
      credits,
      annualRateBps: 795,
      rateSchedule: canaraRateSchedule,
      tenureMonths: 360,
      dueDate: "2027-01-12",
      dueDay: 12,
      moratoriumEnabled: true,
      moratoriumStartDate: "2026-11-12",
      moratoriumEndDate: "2027-12-11",
    });

    expect(installment).not.toBeNull();
    expect(installment!.periodStart).toBe("2026-12-12");
    expect(installment!.segments).toHaveLength(1);
    expect(installment!.segments[0]).toMatchObject({
      fromDate: "2026-12-12",
      toDate: "2027-01-11",
      days: 31,
      annualRateBps: 795,
    });
    expect(installment!.interestPaise).toBe(
      Math.round((35_00_000_00 * 795 * 31) / (10_000 * 365)),
    );
  });

  it("uses the initial rate for disbursements before the recorded rate history", () => {
    const result = accrueInterestPaise({
      credits,
      annualRateBps: 795,
      rateSchedule: [
        { effectiveFrom: "2026-11-16", annualRateBps: 745 },
        { effectiveFrom: "2026-12-05", annualRateBps: 795 },
      ],
      fromDate: "2026-11-12",
      toDate: "2026-12-12",
    });
    expect(result.interestPaise).toBe(18_09_315);
  });

  it("cuts moratorium early so due date uses post-moratorium EMI", () => {
    const installment = computeInstallmentExpectation({
      credits,
      annualRateBps: 795,
      rateSchedule: canaraRateSchedule,
      tenureMonths: 360,
      dueDate: "2026-12-12",
      dueDay: 12,
      moratoriumEnabled: true,
      moratoriumStartDate: "2026-11-12",
      // Ended before Dec due → EMI path
      moratoriumEndDate: "2026-12-01",
    });

    expect(installment).not.toBeNull();
    expect(installment!.inMoratorium).toBe(false);
    expect(installment!.emiPaise).not.toBeNull();
    expect(installment!.expectedPaise).toBe(installment!.emiPaise);
  });
});

describe("classifyVariance", () => {
  it("marks MATCH / SHORTFALL / EXCESS", () => {
    expect(classifyVariance(16_419_00, 16_419_00).varianceStatus).toBe("MATCH");
    expect(classifyVariance(10_000_00, 16_419_00).varianceStatus).toBe(
      "SHORTFALL",
    );
    expect(classifyVariance(20_000_00, 16_419_00).varianceStatus).toBe("EXCESS");
  });

  it("builds manager talking points", () => {
    expect(
      varianceTalkingPoint("SHORTFALL", 10_000_00, 16_419_00, -6_419_00),
    ).toContain("shortfall");
    expect(
      varianceTalkingPoint("EXCESS", 20_000_00, 16_419_00, 3_581_00),
    ).toContain("excess");
    expect(
      varianceTalkingPoint("MATCH", 16_419_00, 16_419_00, 0),
    ).toContain("reconciled");
  });
});

describe("rate schedule boundaries", () => {
  it("splits segments when rate changes mid-window", () => {
    const result = accrueInterestPaise({
      credits: [{ date: "2026-11-12", amountPaise: 25_00_000_00 }],
      annualRateBps: 745,
      rateSchedule: [
        { effectiveFrom: "2026-11-12", annualRateBps: 745 },
        { effectiveFrom: "2026-12-05", annualRateBps: 795 },
      ],
      fromDate: "2026-11-12",
      toDate: "2026-12-12",
    });
    expect(result.segments.length).toBeGreaterThanOrEqual(2);
    expect(result.segments[0]?.annualRateBps).toBe(745);
    expect(result.segments.some((s) => s.annualRateBps === 795)).toBe(true);
  });
});

describe("suggestEmiPaise", () => {
  it("still computes reducing-balance EMI after moratorium", () => {
    const emi = suggestEmiPaise({
      principalPaise: 35_00_000_00,
      annualRateBps: 795,
      tenureMonths: 360,
    });
    expect(emi).not.toBeNull();
    expect(emi!).toBeGreaterThan(20_000_00);
    expect(emi!).toBeLessThan(30_000_00);
  });
});
