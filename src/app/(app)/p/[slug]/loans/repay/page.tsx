import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { LoanMultiRepayForm } from "@/components/loans/loan-multi-repay-form";
import { LoanPaperShell } from "@/components/loans/loan-paper-shell";
import { formatDateInput } from "@/lib/dates";
import { formatInrFromPaise } from "@/lib/money";
import { roleHasPermission } from "@/server/authorization";
import { isCloudinaryConfigured } from "@/server/documents/cloudinary";
import { getLoanOverview } from "@/server/loans/service";

export const metadata: Metadata = {
  title: "Multi-return rotational",
};

export default async function MultiLoanRepayPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { role, facility, balances, openDiversions } =
    await getLoanOverview(slug);
  if (!roleHasPermission(role, "LOAN_CREATE")) notFound();
  if (!facility || !balances) {
    redirect(`/p/${slug}/loans/setup`);
  }

  return (
    <LoanPaperShell
      eyebrow="Home loan"
      title="Multi-return"
      description={`Close several open rotational diversions in one bank return. Open ${formatInrFromPaise(balances.openRotational)} across ${openDiversions.length} payment${openDiversions.length === 1 ? "" : "s"}.`}
      backHref={`/p/${slug}/loans`}
    >
      <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
        Each selected diversion gets its own repayment row for audit. They share
        one batch id, date, method, UTR, and screenshots.
      </div>
      <LoanMultiRepayForm
        slug={slug}
        cloudinaryReady={isCloudinaryConfigured()}
        initialDate={formatDateInput(new Date())}
        openDiversions={openDiversions.map((row) => ({
          id: row.id,
          loanNumber: row.loanNumber,
          outstanding: row.outstanding,
          description: row.description,
          paidTo: row.paidTo,
          daysOpen: row.daysOpen,
        }))}
      />
    </LoanPaperShell>
  );
}
