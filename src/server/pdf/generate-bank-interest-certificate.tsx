import { renderToBuffer } from "@react-pdf/renderer";

import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  classifyVariance,
  type VarianceStatus,
} from "@/server/bank-repayments/emi";
import {
  expectationForPeriodFromAccrual,
  getBankRepaymentAccrualContext,
  getBankRepaymentOverview,
} from "@/server/bank-repayments/service";
import { CANARA_HOME_LOAN } from "@/server/loans/canara-home-loan";

import { BankInterestCertificateDocument } from "./bank-interest-certificate-document";
import {
  certificateFileName,
  fyLabel,
  indianFyMonths,
  type BankInterestCertificateData,
  type BankInterestCertificateMonth,
} from "./bank-interest-certificate-types";
import { buildPrincipalSteps, ratePercentLabel } from "./bank-emi-types";

export type GeneratedBankInterestCertificate = {
  bytes: Buffer;
  fileName: string;
  contentType: "application/pdf";
};

function periodLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 15)));
}

export async function generateBankInterestCertificate(
  slug: string,
  fyStartYear: number,
): Promise<GeneratedBankInterestCertificate> {
  if (
    !Number.isInteger(fyStartYear) ||
    fyStartYear < 2000 ||
    fyStartYear > 2100
  ) {
    throw new AppError("VALIDATION", "Provide a valid financial year start.");
  }

  const ctx = await getBankRepaymentAccrualContext(slug);
  if (!ctx) {
    throw new AppError(
      "NOT_FOUND",
      "Home Loan facility is required before generating a certificate.",
    );
  }

  const overview = await getBankRepaymentOverview(slug);
  const paidByPeriod = new Map(
    overview.repayments.map((row) => [
      `${row.periodYear}-${row.periodMonth}`,
      row,
    ]),
  );

  const months: BankInterestCertificateMonth[] = [];
  let totalExpected = 0;
  let totalPaid = 0;
  let totalInterest = 0;

  for (const { periodYear, periodMonth } of indianFyMonths(fyStartYear)) {
    const expectation = expectationForPeriodFromAccrual(
      ctx.accrual,
      periodYear,
      periodMonth,
    );
    const paid = paidByPeriod.get(`${periodYear}-${periodMonth}`);
    const expectedPaise =
      paid?.expectedAmount ?? expectation?.expectedPaise ?? null;
    const interestPaise = expectation?.interestPaise ?? 0;
    const paidPaise = paid?.amount ?? null;
    const classified =
      paidPaise != null
        ? classifyVariance(paidPaise, expectedPaise)
        : null;
    const varianceStatus =
      paid?.varianceStatus && paid.varianceStatus !== "UNSET"
        ? (paid.varianceStatus as VarianceStatus)
        : (classified?.varianceStatus ?? null);
    const variancePaise =
      paid?.varianceStatus && paid.varianceStatus !== "UNSET"
        ? paid.variancePaise
        : (classified?.variancePaise ?? null);

    if (expectedPaise != null) totalExpected += expectedPaise;
    if (paidPaise != null) totalPaid += paidPaise;
    totalInterest += interestPaise;

    months.push({
      periodYear,
      periodMonth,
      periodLabel: periodLabel(periodYear, periodMonth),
      expectedPaise,
      paidPaise,
      interestPaise,
      bankDemandPaise: paid?.bankDemandPaise ?? null,
      varianceStatus,
      variancePaise,
    });
  }

  const facility = ctx.facility;
  const lenderRaw = facility.lenderName?.trim() || "";
  const data: BankInterestCertificateData = {
    projectName: ctx.project.name,
    lenderName: /home loan|916 product|housing finance/i.test(lenderRaw)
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
    fyStartYear,
    fyLabel: fyLabel(fyStartYear),
    months,
    totals: {
      expectedPaise: totalExpected,
      paidPaise: totalPaid,
      interestPaise: totalInterest,
    },
    rateSchedule: ctx.accrual.rateSchedule ?? [],
    principalSteps: buildPrincipalSteps(ctx.accrual.credits),
    generatedAt: new Date(),
  };

  void ratePercentLabel(facility.interestRateBps);

  const bytes = await renderToBuffer(
    <BankInterestCertificateDocument data={data} /> as Parameters<
      typeof renderToBuffer
    >[0],
  );
  const fileName = certificateFileName(ctx.project.name, fyStartYear);

  logger.info("Bank interest certificate generated", {
    slug,
    fyStartYear,
    months: months.length,
    bytes: bytes.byteLength,
  });

  return {
    bytes: Buffer.from(bytes),
    fileName,
    contentType: "application/pdf",
  };
}
