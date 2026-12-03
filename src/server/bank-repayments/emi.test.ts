import { describe, expect, it } from "vitest";

import {
  accrueInterestPaise,
  classifyVariance,
  computeInstallmentExpectation,
  daysInclusive,
  suggestEmiPaise,
  varianceTalkingPoint,
} from "./emi";

const credits = [
  { date: "2026-11-16", amountPaise: 25_00_000_00 },
  { date: "2026-11-30", amountPaise: 10_00_000_00 },
];

describe("daily interest accrual (365-day)", () => {
  it("counts inclusive calendar days", () => {
    expect(daysInclusive("2026-11-16", "2026-11-29")).toBe(14);
    expect(daysInclusive("2026-11-30", "2026-12-12")).toBe(13);
  });

  it("accrues on 25L then 35L across Nov→Dec billing window", () => {
    const result = accrueInterestPaise({
      credits,
      annualRateBps: 745,
      fromDate: "2026-11-16",
      toDate: "2026-12-12",
    });

    expect(result.segments).toHaveLength(2);
    expect(result.segments[0]).toMatchObject({
      fromDate: "2026-11-16",
      toDate: "2026-11-29",
      days: 14,
      principalPaise: 25_00_000_00,
      annualRateBps: 745,
    });
    expect(result.segments[1]).toMatchObject({
      fromDate: "2026-11-30",
      toDate: "2026-12-12",
      days: 13,
      principalPaise: 35_00_000_00,
      annualRateBps: 745,
    });

    // Exact: 25L*7.45%/365*14 + 35L*7.45%/365*13
    const expectedExact =
      (25_00_000_00 * 745 * 14) / (10_000 * 365) +
      (35_00_000_00 * 745 * 13) / (10_000 * 365);
    expect(result.interestPaise).toBe(Math.round(expectedExact));
    expect(result.interestPaise).toBeGreaterThan(15_000_00);
    expect(result.interestPaise).toBeLessThan(20_000_00);
  });

  it("returns interest-only expectation during moratorium", () => {
    const installment = computeInstallmentExpectation({
      credits,
      annualRateBps: 745,
      tenureMonths: 360,
      dueDate: "2026-12-12",
      dueDay: 12,
      moratoriumEnabled: true,
      moratoriumStartDate: "2026-11-16",
      moratoriumEndDate: "2027-12-11",
    });

    expect(installment).not.toBeNull();
    expect(installment!.inMoratorium).toBe(true);
    expect(installment!.periodStart).toBe("2026-11-16");
    expect(installment!.periodEnd).toBe("2026-12-12");
    expect(installment!.expectedPaise).toBe(installment!.interestPaise);
    expect(installment!.emiPaise).toBeNull();
  });

  it("cuts moratorium early so due date uses post-moratorium EMI", () => {
    const installment = computeInstallmentExpectation({
      credits,
      annualRateBps: 745,
      tenureMonths: 360,
      dueDate: "2026-12-12",
      dueDay: 12,
      moratoriumEnabled: true,
      moratoriumStartDate: "2026-11-16",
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
      credits: [{ date: "2026-11-16", amountPaise: 25_00_000_00 }],
      annualRateBps: 745,
      rateSchedule: [
        { effectiveFrom: "2026-11-16", annualRateBps: 745 },
        { effectiveFrom: "2026-11-30", annualRateBps: 750 },
      ],
      fromDate: "2026-11-16",
      toDate: "2026-12-12",
    });
    expect(result.segments.length).toBeGreaterThanOrEqual(2);
    expect(result.segments[0]?.annualRateBps).toBe(745);
    expect(result.segments.some((s) => s.annualRateBps === 750)).toBe(true);
  });
});

describe("suggestEmiPaise", () => {
  it("still computes reducing-balance EMI after moratorium", () => {
    const emi = suggestEmiPaise({
      principalPaise: 35_00_000_00,
      annualRateBps: 745,
      tenureMonths: 360,
    });
    expect(emi).not.toBeNull();
    expect(emi!).toBeGreaterThan(20_000_00);
    expect(emi!).toBeLessThan(30_000_00);
  });
});
