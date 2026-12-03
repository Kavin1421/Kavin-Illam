import { describe, expect, it } from "vitest";

import { buildEmiScheduleGrid } from "./schedule";

describe("EMI schedule grid", () => {
  it("marks paid, due, missed, and upcoming months", () => {
    const paid = new Map<string, string>([["2026-01", "r1"]]);
    // Fixed "now": 5 Mar 2026 IST → due day 10 means March is still DUE.
    const now = new Date("2026-03-05T06:00:00.000Z");
    const grid = buildEmiScheduleGrid({
      startYear: 2026,
      startMonth: 1,
      dueDay: 10,
      paidPeriods: paid,
      now,
    });

    expect(grid.map((row) => `${row.month}:${row.status}`)).toEqual([
      "1:PAID",
      "2:MISSED",
      "3:DUE",
      "4:UPCOMING",
    ]);
    expect(grid[0]?.repaymentId).toBe("r1");
  });

  it("flips current month to MISSED after due day", () => {
    const now = new Date("2026-03-15T06:00:00.000Z");
    const grid = buildEmiScheduleGrid({
      startYear: 2026,
      startMonth: 3,
      dueDay: 10,
      paidPeriods: new Map(),
      now,
    });
    expect(grid[0]?.status).toBe("MISSED");
    expect(grid[1]?.status).toBe("UPCOMING");
  });
});
