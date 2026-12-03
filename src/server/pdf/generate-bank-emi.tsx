import { renderToBuffer } from "@react-pdf/renderer";

import { formatDate } from "@/lib/dates";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  classifyVariance,
  varianceStatusLabel,
  varianceTalkingPoint,
  type BankRepaymentAccrualContext,
  type VarianceStatus,
} from "@/server/bank-repayments/emi";
import {
  expectationForPeriodFromAccrual,
  getBankRepayment,
  getBankRepaymentAccrualContext,
  getBankRepaymentOverview,
} from "@/server/bank-repayments/service";
import type { BankRepaymentListItem } from "@/server/bank-repayments/types";
import { CANARA_HOME_LOAN } from "@/server/loans/canara-home-loan";

import { BankEmiDocument } from "./bank-emi-document";
import {
  bankEmiPdfFileName,
  ratePercentLabel,
  segmentFormula,
  type BankEmiPdfData,
  type BankEmiPdfLedgerRow,
} from "./bank-emi-types";

export type GeneratedBankEmiPdf = {
  bytes: Buffer;
  fileName: string;
  contentType: "application/pdf";
};

function periodLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 15)));
}

function withFacilityDefaults(facility: {
  lenderName?: string | null;
  bankCustomerId?: string | null;
  loanAccountNumber?: string | null;
  bankBranch?: string | null;
  interestRateBps?: number | null;
}) {
  const lenderRaw = facility.lenderName?.trim() || "";
  const lenderLooksLikeProduct =
    /home loan|916 product|housing finance/i.test(lenderRaw);
  return {
    lenderName: lenderLooksLikeProduct
      ? CANARA_HOME_LOAN.lenderName
      : lenderRaw || CANARA_HOME_LOAN.lenderName,
    bankCustomerId:
      facility.bankCustomerId?.trim() || CANARA_HOME_LOAN.customerId,
    loanAccountNumber:
      facility.loanAccountNumber?.trim() ||
      CANARA_HOME_LOAN.accountNumber ||
      null,
    bankBranch: facility.bankBranch?.trim() || CANARA_HOME_LOAN.branch,
    bankIfsc: CANARA_HOME_LOAN.ifsc,
    accountHolderName: CANARA_HOME_LOAN.accountHolderName,
    annualRatePercent: ratePercentLabel(facility.interestRateBps),
  };
}

function emptyLedgerTotals(): BankEmiPdfData["ledgerTotals"] {
  return {
    expectedPaise: 0,
    paidPaise: 0,
    netVariancePaise: 0,
    matchCount: 0,
    shortfallCount: 0,
    excessCount: 0,
  };
}

function buildPaymentLedger(params: {
  repayments: BankRepaymentListItem[];
  accrual: BankRepaymentAccrualContext | null;
  periodYear: number;
  periodMonth: number;
}): {
  ledger: BankEmiPdfLedgerRow[];
  totals: BankEmiPdfData["ledgerTotals"];
  current: BankEmiPdfLedgerRow | null;
} {
  const sorted = [...params.repayments].sort((a, b) => {
    if (a.periodYear !== b.periodYear) return a.periodYear - b.periodYear;
    return a.periodMonth - b.periodMonth;
  });

  const totals = emptyLedgerTotals();
  const ledger: BankEmiPdfLedgerRow[] = sorted.map((row) => {
    const expectation = params.accrual
      ? expectationForPeriodFromAccrual(
          params.accrual,
          row.periodYear,
          row.periodMonth,
        )
      : null;
    const expectedPaise =
      row.expectedAmount ?? expectation?.expectedPaise ?? null;
    const classified = classifyVariance(row.amount, expectedPaise);
    const varianceStatus =
      row.varianceStatus && row.varianceStatus !== "UNSET"
        ? (row.varianceStatus as VarianceStatus)
        : classified.varianceStatus;
    const variancePaise =
      row.varianceStatus && row.varianceStatus !== "UNSET"
        ? row.variancePaise
        : classified.variancePaise;

    totals.paidPaise += row.amount;
    if (expectedPaise != null) totals.expectedPaise += expectedPaise;
    totals.netVariancePaise += variancePaise;
    if (varianceStatus === "MATCH") totals.matchCount += 1;
    else if (varianceStatus === "SHORTFALL") totals.shortfallCount += 1;
    else if (varianceStatus === "EXCESS") totals.excessCount += 1;

    return {
      periodLabel: periodLabel(row.periodYear, row.periodMonth),
      periodYear: row.periodYear,
      periodMonth: row.periodMonth,
      dueDate: expectation?.dueDate ?? null,
      paymentDate: formatDate(row.transactionDate),
      referenceNumber: row.referenceNumber,
      expectedPaise,
      paidPaise: row.amount,
      variancePaise,
      varianceStatus,
      talkingPoint: varianceTalkingPoint(
        varianceStatus,
        row.amount,
        expectedPaise,
        variancePaise,
        "Rs.",
      ),
      isCurrentPeriod:
        row.periodYear === params.periodYear &&
        row.periodMonth === params.periodMonth,
    };
  });

  const current =
    ledger.find((row) => row.isCurrentPeriod) ??
    null;

  return { ledger, totals, current };
}

export async function generatePaidBankEmiPdf(
  slug: string,
  repaymentId: string,
  includeDerivation: boolean,
): Promise<GeneratedBankEmiPdf> {
  const { project, facility, repayment } = await getBankRepayment(
    slug,
    repaymentId,
  );
  const accrualCtx = await getBankRepaymentAccrualContext(slug);
  const expectation = accrualCtx
    ? expectationForPeriodFromAccrual(
        accrualCtx.accrual,
        repayment.periodYear,
        repayment.periodMonth,
      )
    : null;

  const overview = await getBankRepaymentOverview(slug);
  const { ledger, totals, current } = buildPaymentLedger({
    repayments: overview.repayments,
    accrual: accrualCtx?.accrual ?? null,
    periodYear: repayment.periodYear,
    periodMonth: repayment.periodMonth,
  });

  const expectedPaise =
    expectation?.expectedPaise ??
    repayment.expectedAmount ??
    current?.expectedPaise ??
    repayment.amount;
  const paidPaise = repayment.amount;
  const classified = classifyVariance(paidPaise, expectedPaise);
  const varianceStatus =
    (current?.varianceStatus as VarianceStatus | undefined) ??
    (repayment.varianceStatus !== "UNSET"
      ? (repayment.varianceStatus as VarianceStatus)
      : classified.varianceStatus);
  const variancePaise =
    current?.variancePaise ??
    (repayment.varianceStatus !== "UNSET"
      ? repayment.variancePaise
      : classified.variancePaise);

  const defaults = withFacilityDefaults(facility);
  const rateBps = facility.interestRateBps ?? 0;
  const segments = (expectation?.segments ?? []).map((seg) => ({
    ...seg,
    formula: segmentFormula(
      seg.principalPaise,
      rateBps,
      seg.days,
      seg.interestPaise,
    ),
  }));

  const data: BankEmiPdfData = {
    projectName: project.name,
    ...defaults,
    dayCountBasis: "365",
    periodLabel: periodLabel(repayment.periodYear, repayment.periodMonth),
    periodYear: repayment.periodYear,
    periodMonth: repayment.periodMonth,
    dueDate: expectation?.dueDate ?? "—",
    periodStart: expectation?.periodStart ?? "—",
    periodEnd: expectation?.periodEnd ?? "—",
    inMoratorium: expectation?.inMoratorium ?? false,
    expectedPaise,
    interestPaise: expectation?.interestPaise ?? repayment.amount,
    paidPaise,
    paymentDate: formatDate(repayment.transactionDate),
    source: repayment.source,
    paymentMethod: repayment.paymentMethod,
    referenceNumber: repayment.referenceNumber,
    varianceStatus,
    variancePaise,
    varianceTalkingPoint: varianceTalkingPoint(
      varianceStatus,
      paidPaise,
      expectedPaise,
      variancePaise,
      "Rs.",
    ),
    includeDerivation,
    segments,
    paymentLedger: ledger,
    ledgerTotals: totals,
    mode: "PAID",
    generatedAt: new Date(),
  };

  const bytes = await renderToBuffer(
    <BankEmiDocument data={data} /> as Parameters<typeof renderToBuffer>[0],
  );
  const fileName = bankEmiPdfFileName(
    project.name,
    repayment.periodYear,
    repayment.periodMonth,
    "PAID",
  );

  logger.info("Bank EMI paid PDF generated", {
    slug,
    repaymentId,
    includeDerivation,
    varianceStatus,
    ledgerRows: ledger.length,
    bytes: bytes.byteLength,
  });

  return {
    bytes: Buffer.from(bytes),
    fileName,
    contentType: "application/pdf",
  };
}

export async function generateAdhocBankEmiPdf(
  slug: string,
  periodYear: number,
  periodMonth: number,
  includeDerivation: boolean,
): Promise<GeneratedBankEmiPdf> {
  const ctx = await getBankRepaymentAccrualContext(slug);
  if (!ctx) {
    throw new AppError(
      "NOT_FOUND",
      "Home Loan facility is required before generating a PDF.",
    );
  }

  const expectation = expectationForPeriodFromAccrual(
    ctx.accrual,
    periodYear,
    periodMonth,
  );
  if (!expectation) {
    throw new AppError(
      "VALIDATION",
      "No interest could be calculated for this period. Check disbursements and rate.",
    );
  }

  const overview = await getBankRepaymentOverview(slug);
  const { ledger, totals, current } = buildPaymentLedger({
    repayments: overview.repayments,
    accrual: ctx.accrual,
    periodYear,
    periodMonth,
  });

  const defaults = withFacilityDefaults(ctx.facility);
  const rateBps = ctx.facility.interestRateBps ?? 0;
  const segments = expectation.segments.map((seg) => ({
    ...seg,
    formula: segmentFormula(
      seg.principalPaise,
      rateBps,
      seg.days,
      seg.interestPaise,
    ),
  }));

  const paidPaise = current?.paidPaise ?? null;
  const expectedPaise = expectation.expectedPaise;
  const varianceStatus = current?.varianceStatus ?? null;
  const variancePaise = current?.variancePaise ?? null;

  const data: BankEmiPdfData = {
    projectName: ctx.project.name,
    ...defaults,
    dayCountBasis: "365",
    periodLabel: periodLabel(periodYear, periodMonth),
    periodYear,
    periodMonth,
    dueDate: expectation.dueDate,
    periodStart: expectation.periodStart,
    periodEnd: expectation.periodEnd,
    inMoratorium: expectation.inMoratorium,
    expectedPaise,
    interestPaise: expectation.interestPaise,
    paidPaise,
    paymentDate: current?.paymentDate ?? null,
    source: null,
    paymentMethod: null,
    referenceNumber: current?.referenceNumber ?? null,
    varianceStatus,
    variancePaise,
    varianceTalkingPoint: current
      ? current.talkingPoint
      : `Auto-computed installment for ${periodLabel(periodYear, periodMonth)} is Rs.${(expectedPaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}. Not yet recorded as paid.`,
    includeDerivation,
    segments,
    paymentLedger: ledger,
    ledgerTotals: totals,
    mode: "ADHOC",
    generatedAt: new Date(),
  };

  const bytes = await renderToBuffer(
    <BankEmiDocument data={data} /> as Parameters<typeof renderToBuffer>[0],
  );
  const fileName = bankEmiPdfFileName(
    ctx.project.name,
    periodYear,
    periodMonth,
    "ADHOC",
  );

  logger.info("Bank EMI ad-hoc PDF generated", {
    slug,
    periodYear,
    periodMonth,
    includeDerivation,
    varianceStatus: varianceStatus ?? "NONE",
    varianceLabel: varianceStatus ? varianceStatusLabel(varianceStatus) : null,
    ledgerRows: ledger.length,
    bytes: bytes.byteLength,
  });

  return {
    bytes: Buffer.from(bytes),
    fileName,
    contentType: "application/pdf",
  };
}
