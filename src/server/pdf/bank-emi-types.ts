import {
  segmentInterestFormula,
  type AccrualSegment,
  type DisbursementCredit,
  type RateScheduleEntry,
  type VarianceStatus,
} from "@/server/bank-repayments/emi";

export type { AccrualSegment };

export type BankEmiPdfSegment = AccrualSegment & {
  formula: string;
};

export type BankEmiPdfLedgerRow = {
  periodLabel: string;
  periodYear: number;
  periodMonth: number;
  dueDate: string | null;
  paymentDate: string | null;
  referenceNumber: string | null;
  expectedPaise: number | null;
  paidPaise: number;
  bankDemandPaise: number | null;
  variancePaise: number;
  varianceStatus: VarianceStatus;
  talkingPoint: string;
  isCurrentPeriod: boolean;
};

export type BankEmiPdfPrincipalStep = {
  date: string;
  creditPaise: number;
  outstandingPaise: number;
};

export type BankEmiPdfProofAnnex = {
  title: string;
  documentNumber: string;
  mimeType: string | null;
  /** PNG/JPEG bytes for Image; null for non-image proofs. */
  imageBytes: Buffer | null;
  imageFormat: "png" | "jpg" | null;
};

export type BankEmiPdfData = {
  projectName: string;
  lenderName: string | null;
  bankCustomerId: string | null;
  loanAccountNumber: string | null;
  bankBranch: string | null;
  bankIfsc: string | null;
  accountHolderName: string | null;
  annualRatePercent: string;
  dayCountBasis: "365";
  periodLabel: string;
  periodYear: number;
  periodMonth: number;
  dueDate: string;
  periodStart: string;
  periodEnd: string;
  inMoratorium: boolean;
  expectedPaise: number;
  interestPaise: number;
  paidPaise: number | null;
  paymentDate: string | null;
  source: string | null;
  paymentMethod: string | null;
  referenceNumber: string | null;
  bankDemandPaise: number | null;
  bankDemandTalkingPoint: string | null;
  varianceStatus: VarianceStatus | null;
  variancePaise: number | null;
  varianceTalkingPoint: string | null;
  includeDerivation: boolean;
  includeProofs: boolean;
  segments: BankEmiPdfSegment[];
  rateSchedule: RateScheduleEntry[];
  principalSteps: BankEmiPdfPrincipalStep[];
  paymentLedger: BankEmiPdfLedgerRow[];
  ledgerTotals: {
    expectedPaise: number;
    paidPaise: number;
    netVariancePaise: number;
    matchCount: number;
    shortfallCount: number;
    excessCount: number;
  };
  proofAnnexes: BankEmiPdfProofAnnex[];
  mode: "PAID" | "ADHOC";
  generatedAt: Date;
};

export function bankEmiPdfFileName(
  projectName: string,
  year: number,
  month: number,
  mode: "PAID" | "ADHOC",
): string {
  const project = projectName.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-");
  const mm = String(month).padStart(2, "0");
  const kind = mode === "PAID" ? "Bank-EMI-Receipt" : "Bank-EMI-Estimate";
  return `${project || "Kavin-Illam"}-${kind}-${year}-${mm}.pdf`;
}

export function ratePercentLabel(bps: number | null | undefined): string {
  if (bps == null) return "—";
  return (bps / 100).toFixed(2);
}

/** Helvetica has no ₹ glyph — PDF workings use Rs. */
export function segmentFormula(
  principalPaise: number,
  annualRateBps: number,
  days: number,
  interestPaise: number,
): string {
  return segmentInterestFormula(
    principalPaise,
    annualRateBps,
    days,
    interestPaise,
    "Rs.",
  );
}

export function buildPrincipalSteps(
  credits: DisbursementCredit[],
): BankEmiPdfPrincipalStep[] {
  const sorted = [...credits].sort((a, b) => a.date.localeCompare(b.date));
  let outstanding = 0;
  return sorted.map((credit) => {
    outstanding += credit.amountPaise;
    return {
      date: credit.date,
      creditPaise: credit.amountPaise,
      outstandingPaise: outstanding,
    };
  });
}
