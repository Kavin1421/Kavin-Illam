import type {
  RateScheduleEntry,
  VarianceStatus,
} from "@/server/bank-repayments/emi";

import type { BankEmiPdfPrincipalStep } from "./bank-emi-types";

export type BankInterestCertificateMonth = {
  periodYear: number;
  periodMonth: number;
  periodLabel: string;
  expectedPaise: number | null;
  paidPaise: number | null;
  interestPaise: number;
  bankDemandPaise: number | null;
  varianceStatus: VarianceStatus | null;
  variancePaise: number | null;
};

export type BankInterestCertificateData = {
  projectName: string;
  lenderName: string | null;
  bankCustomerId: string | null;
  loanAccountNumber: string | null;
  bankBranch: string | null;
  bankIfsc: string | null;
  accountHolderName: string | null;
  fyStartYear: number;
  fyLabel: string;
  months: BankInterestCertificateMonth[];
  totals: {
    expectedPaise: number;
    paidPaise: number;
    interestPaise: number;
  };
  rateSchedule: RateScheduleEntry[];
  principalSteps: BankEmiPdfPrincipalStep[];
  generatedAt: Date;
};

/** Indian FY starting April of `fyStartYear` (e.g. 2026 → FY 2026–27). */
export function indianFyMonths(fyStartYear: number): Array<{
  periodYear: number;
  periodMonth: number;
}> {
  const months: Array<{ periodYear: number; periodMonth: number }> = [];
  for (let month = 4; month <= 12; month += 1) {
    months.push({ periodYear: fyStartYear, periodMonth: month });
  }
  for (let month = 1; month <= 3; month += 1) {
    months.push({ periodYear: fyStartYear + 1, periodMonth: month });
  }
  return months;
}

export function fyLabel(fyStartYear: number): string {
  const end = String(fyStartYear + 1).slice(-2);
  return `${fyStartYear}–${end}`;
}

export function certificateFileName(
  projectName: string,
  fyStartYear: number,
): string {
  const project = projectName.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-");
  return `${project || "Kavin-Illam"}-Interest-Certificate-FY-${fyLabel(fyStartYear)}.pdf`;
}
