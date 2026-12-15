import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BankRepaymentForm } from "@/components/bank-repayments/bank-repayment-forms";
import { LoanPaperShell } from "@/components/loans/loan-paper-shell";
import { formatDateInput } from "@/lib/dates";
import { rupeeInputFromPaise } from "@/lib/money";
import { roleHasPermission } from "@/server/authorization";
import {
  expectationForPeriodFromAccrual,
  getBankRepayment,
  getBankRepaymentAccrualContext,
} from "@/server/bank-repayments/service";
import { isCloudinaryConfigured } from "@/server/documents/cloudinary";

export const metadata: Metadata = {
  title: "Edit bank EMI",
};

export default async function EditBankRepaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; repaymentId: string }>;
  searchParams: Promise<{ topUp?: string }>;
}) {
  const { slug, repaymentId } = await params;
  const { topUp } = await searchParams;
  const [{ role, facility, balances, repayment }, accrualCtx] =
    await Promise.all([
      getBankRepayment(slug, repaymentId),
      getBankRepaymentAccrualContext(slug),
    ]);
  if (!roleHasPermission(role, "LOAN_EDIT")) notFound();

  const existingProofCount =
    repayment.proofDocuments?.length ??
    (repayment.proofDocumentId ? 1 : 0);

  const liveExpectation = accrualCtx
    ? expectationForPeriodFromAccrual(
        accrualCtx.accrual,
        repayment.periodYear,
        repayment.periodMonth,
      )
    : null;
  const expectedPaise =
    liveExpectation?.expectedPaise ??
    repayment.expectedAmount ??
    facility.expectedEmiAmount ??
    null;
  const amountRupees =
    topUp === "1" &&
    repayment.varianceStatus === "SHORTFALL" &&
    expectedPaise != null
      ? rupeeInputFromPaise(expectedPaise)
      : rupeeInputFromPaise(repayment.amount);

  return (
    <LoanPaperShell
      eyebrow="Bank repayment"
      title="Edit EMI"
      description="Period and payment source stay locked. You can update amount, proofs, and notes."
      backHref={`/p/${slug}/bank-repayments/${repaymentId}`}
      backLabel="Cancel"
    >
      <BankRepaymentForm
        slug={slug}
        repaymentId={repaymentId}
        cloudinaryReady={isCloudinaryConfigured()}
        availablePaise={balances?.available ?? 0}
        expectedEmiPaise={expectedPaise}
        accrual={accrualCtx?.accrual ?? null}
        serverExpectation={liveExpectation}
        sourceLocked
        existingProofCount={existingProofCount}
        initial={{
          periodYear: repayment.periodYear,
          periodMonth: repayment.periodMonth,
          amountRupees,
          transactionDate: formatDateInput(repayment.transactionDate),
          source: repayment.source,
          paymentMethod: repayment.paymentMethod,
          referenceNumber: repayment.referenceNumber,
          description: repayment.description,
          notes: repayment.notes,
          principalPortionRupees:
            repayment.principalPortion != null
              ? rupeeInputFromPaise(repayment.principalPortion)
              : "",
          interestPortionRupees:
            repayment.interestPortion != null
              ? rupeeInputFromPaise(repayment.interestPortion)
              : "",
          bankDemandRupees:
            repayment.bankDemandPaise != null
              ? rupeeInputFromPaise(repayment.bankDemandPaise)
              : "",
        }}
      />
    </LoanPaperShell>
  );
}
