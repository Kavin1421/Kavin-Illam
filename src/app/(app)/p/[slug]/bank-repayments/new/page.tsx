import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { BankRepaymentForm } from "@/components/bank-repayments/bank-repayment-forms";
import { LoanPaperShell } from "@/components/loans/loan-paper-shell";
import { formatDateInput } from "@/lib/dates";
import { formatInrFromPaise, rupeeInputFromPaise } from "@/lib/money";
import { roleHasPermission } from "@/server/authorization";
import {
  expectationForPeriodFromAccrual,
  getBankRepaymentAccrualContext,
} from "@/server/bank-repayments/service";
import { isCloudinaryConfigured } from "@/server/documents/cloudinary";

export const metadata: Metadata = {
  title: "Record bank EMI",
};

export default async function NewBankRepaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const { slug } = await params;
  const { year, month } = await searchParams;
  const ctx = await getBankRepaymentAccrualContext(slug);
  if (!ctx) {
    redirect(`/p/${slug}/loans/setup`);
  }
  if (!roleHasPermission(ctx.role, "LOAN_CREATE")) notFound();

  const periodYear = year ? Number.parseInt(year, 10) : ctx.periodYear;
  const periodMonth = month ? Number.parseInt(month, 10) : ctx.periodMonth;
  const safeYear = Number.isFinite(periodYear) ? periodYear : ctx.periodYear;
  const safeMonth = Number.isFinite(periodMonth)
    ? periodMonth
    : ctx.periodMonth;

  const expectation = expectationForPeriodFromAccrual(
    ctx.accrual,
    safeYear,
    safeMonth,
  );

  return (
    <LoanPaperShell
      eyebrow="Bank repayment"
      title="Record EMI"
      description={`Available in loan wallet ${formatInrFromPaise(ctx.balances.available)}. Own-funds payments stay off the wallet.`}
      backHref={`/p/${slug}/bank-repayments`}
    >
      <BankRepaymentForm
        slug={slug}
        cloudinaryReady={isCloudinaryConfigured()}
        availablePaise={ctx.balances.available}
        expectedEmiPaise={expectation?.expectedPaise ?? null}
        accrual={ctx.accrual}
        serverExpectation={expectation}
        initial={{
          periodYear: safeYear,
          periodMonth: safeMonth,
          amountRupees:
            expectation != null
              ? rupeeInputFromPaise(expectation.expectedPaise)
              : "",
          transactionDate: formatDateInput(new Date()),
          source: "OWN_FUNDS",
        }}
      />
    </LoanPaperShell>
  );
}
