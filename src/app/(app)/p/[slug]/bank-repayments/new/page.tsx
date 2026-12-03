import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { BankRepaymentForm } from "@/components/bank-repayments/bank-repayment-forms";
import { LoanPaperShell } from "@/components/loans/loan-paper-shell";
import { formatDateInput } from "@/lib/dates";
import { formatInrFromPaise } from "@/lib/money";
import { roleHasPermission } from "@/server/authorization";
import { getBankRepaymentOverview } from "@/server/bank-repayments/service";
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
  const { role, facility, balances, currentPeriod } =
    await getBankRepaymentOverview(slug);
  if (!roleHasPermission(role, "LOAN_CREATE")) notFound();
  if (!facility || !balances) {
    redirect(`/p/${slug}/loans/setup`);
  }

  const periodYear = year
    ? Number.parseInt(year, 10)
    : currentPeriod.year;
  const periodMonth = month
    ? Number.parseInt(month, 10)
    : currentPeriod.month;

  return (
    <LoanPaperShell
      eyebrow="Bank repayment"
      title="Record EMI"
      description={`Available in loan wallet ${formatInrFromPaise(balances.available)}. Own-funds payments stay off the wallet.`}
      backHref={`/p/${slug}/bank-repayments`}
    >
      <BankRepaymentForm
        slug={slug}
        cloudinaryReady={isCloudinaryConfigured()}
        availablePaise={balances.available}
        expectedEmiPaise={facility.expectedEmiAmount}
        initial={{
          periodYear: Number.isFinite(periodYear)
            ? periodYear
            : currentPeriod.year,
          periodMonth: Number.isFinite(periodMonth)
            ? periodMonth
            : currentPeriod.month,
          transactionDate: formatDateInput(new Date()),
          source: "OWN_FUNDS",
        }}
      />
    </LoanPaperShell>
  );
}
