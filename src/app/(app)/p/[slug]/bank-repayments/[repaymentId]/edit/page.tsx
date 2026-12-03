import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BankRepaymentForm } from "@/components/bank-repayments/bank-repayment-forms";
import { LoanPaperShell } from "@/components/loans/loan-paper-shell";
import { formatDateInput } from "@/lib/dates";
import { rupeeInputFromPaise } from "@/lib/money";
import { roleHasPermission } from "@/server/authorization";
import { getBankRepayment } from "@/server/bank-repayments/service";
import { isCloudinaryConfigured } from "@/server/documents/cloudinary";

export const metadata: Metadata = {
  title: "Edit bank EMI",
};

export default async function EditBankRepaymentPage({
  params,
}: {
  params: Promise<{ slug: string; repaymentId: string }>;
}) {
  const { slug, repaymentId } = await params;
  const { role, balances, repayment } = await getBankRepayment(
    slug,
    repaymentId,
  );
  if (!roleHasPermission(role, "LOAN_EDIT")) notFound();

  const existingProofCount =
    repayment.proofDocuments?.length ??
    (repayment.proofDocumentId ? 1 : 0);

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
        sourceLocked
        existingProofCount={existingProofCount}
        initial={{
          periodYear: repayment.periodYear,
          periodMonth: repayment.periodMonth,
          amountRupees: rupeeInputFromPaise(repayment.amount),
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
        }}
      />
    </LoanPaperShell>
  );
}
