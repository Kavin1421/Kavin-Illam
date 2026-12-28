import type { Metadata } from "next";
import Link from "next/link";

import { BankRepaymentInvoice } from "@/components/bank-repayments/bank-repayment-invoice";
import { InterestDerivationPanel } from "@/components/bank-repayments/interest-derivation-panel";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { roleHasPermission } from "@/server/authorization";
import { softDeleteBankRepaymentAction } from "@/server/bank-repayments/actions";
import {
  expectationForPeriodFromAccrual,
  getBankRepayment,
  getBankRepaymentAccrualContext,
} from "@/server/bank-repayments/service";

export const metadata: Metadata = {
  title: "Bank EMI receipt",
};

export default async function BankRepaymentDetailPage({
  params,
}: {
  params: Promise<{ slug: string; repaymentId: string }>;
}) {
  const { slug, repaymentId } = await params;
  const [{ role, facility, repayment }, accrualCtx] = await Promise.all([
    getBankRepayment(slug, repaymentId),
    getBankRepaymentAccrualContext(slug),
  ]);
  const canEdit = roleHasPermission(role, "LOAN_EDIT");
  const canDelete = roleHasPermission(role, "LOAN_DELETE");
  const expectation = accrualCtx
    ? expectationForPeriodFromAccrual(
        accrualCtx.accrual,
        repayment.periodYear,
        repayment.periodMonth,
      )
    : null;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center gap-2" data-print-hide>
        <Link
          href={`/p/${slug}/bank-repayments`}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "border-border bg-muted text-foreground",
          )}
        >
          All EMIs
        </Link>
        {canEdit ? (
          <Link
            href={`/p/${slug}/bank-repayments/${repaymentId}/edit`}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "ml-auto border-border bg-muted text-foreground",
            )}
          >
            Edit
          </Link>
        ) : null}
        {canDelete ? (
          <form
            action={softDeleteBankRepaymentAction.bind(
              null,
              slug,
              repaymentId,
            )}
          >
            <input type="hidden" name="deletionReason" value="" />
            <button
              type="submit"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "border-red-400/40 bg-red-500/10 text-red-800 hover:bg-red-500/20",
              )}
            >
              Delete
            </button>
          </form>
        ) : null}
      </div>

      <BankRepaymentInvoice
        slug={slug}
        lenderName={facility.lenderName}
        repayment={repayment}
      />

      {expectation ? (
        <InterestDerivationPanel
          slug={slug}
          expectation={expectation}
          annualRateBps={facility.interestRateBps}
          periodYear={repayment.periodYear}
          periodMonth={repayment.periodMonth}
          repaymentId={repaymentId}
          paidPaise={repayment.amount}
          varianceStatus={repayment.varianceStatus}
          variancePaise={repayment.variancePaise}
          surface="paper"
        />
      ) : null}
    </div>
  );
}
