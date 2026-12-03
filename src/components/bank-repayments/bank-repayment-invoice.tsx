"use client";

import Link from "next/link";

import {
  VarianceBadge,
  varianceBadgeLabel,
} from "@/components/bank-repayments/variance-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

type Proof = {
  id: string;
  fileName: string;
};

export function BankRepaymentInvoice({
  slug,
  lenderName,
  repayment,
}: {
  slug: string;
  lenderName?: string | null;
  repayment: {
    id: string;
    periodYear: number;
    periodMonth: number;
    amount: number;
    source: string;
    paymentMethod?: string | null;
    referenceNumber?: string | null;
    description?: string | null;
    notes?: string | null;
    principalPortion?: number | null;
    interestPortion?: number | null;
    expectedAmount?: number | null;
    variancePaise?: number;
    varianceStatus?: string;
    transactionDate: Date | string;
    proofDocuments?: Proof[];
    linkedLoanTransaction?: {
      id: string;
      loanNumber: string;
    } | null;
  };
}) {
  const period = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(repayment.periodYear, repayment.periodMonth - 1, 15)));

  const proofs = repayment.proofDocuments ?? [];

  return (
    <article className="overflow-hidden rounded-[28px] border border-[#d7e4df] bg-white shadow-[0_24px_60px_rgba(2,44,34,0.12)]">
      <div className="space-y-6 px-5 py-7 sm:px-8 sm:py-9">
        <header className="space-y-1">
          <p className="text-[11px] tracking-[0.16em] text-[#667085] uppercase">
            Kavin Illam · Bank repayment
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#063f3a]">
            EMI · {period}
          </h1>
          <p className="text-sm text-[#667085]">
            {lenderName || "Home Loan bank"} · {formatDate(repayment.transactionDate)}
          </p>
        </header>

        <section className="rounded-2xl border border-[#dce8e3] bg-[#f3faf6] px-5 py-6 text-center">
          <p className="text-[11px] tracking-[0.16em] text-[#667085] uppercase">
            Amount paid
          </p>
          <p className="mt-2 text-4xl font-bold tracking-tight text-[#064e46]">
            {formatInrFromPaise(repayment.amount)}
          </p>
          <p className="mt-2 text-sm text-[#667085]">
            {repayment.source === "LOAN_WALLET"
              ? "Paid from Home Loan wallet"
              : "Paid from own funds"}
          </p>
          {repayment.varianceStatus && repayment.varianceStatus !== "UNSET" ? (
            <div className="mt-3 flex justify-center">
              <VarianceBadge
                status={repayment.varianceStatus}
                variancePaise={repayment.variancePaise ?? 0}
              />
            </div>
          ) : null}
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Meta
            label="Expected EMI"
            value={
              repayment.expectedAmount != null
                ? formatInrFromPaise(repayment.expectedAmount)
                : "—"
            }
          />
          <Meta
            label="Reconciliation"
            value={
              repayment.varianceStatus && repayment.varianceStatus !== "UNSET"
                ? varianceBadgeLabel(
                    repayment.varianceStatus,
                    repayment.variancePaise ?? 0,
                  )
                : "No expected EMI set"
            }
          />
          <Meta
            label="Method"
            value={repayment.paymentMethod?.replaceAll("_", " ") || "—"}
          />
          <Meta label="Reference" value={repayment.referenceNumber || "—"} />
          <Meta
            label="Principal portion"
            value={
              repayment.principalPortion != null
                ? formatInrFromPaise(repayment.principalPortion)
                : "—"
            }
          />
          <Meta
            label="Interest portion"
            value={
              repayment.interestPortion != null
                ? formatInrFromPaise(repayment.interestPortion)
                : "—"
            }
          />
        </section>

        {repayment.linkedLoanTransaction ? (
          <section className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
            <p className="text-[11px] tracking-[0.14em] text-rose-800 uppercase">
              Linked loan debit
            </p>
            <Link
              href={`/p/${slug}/loans/${repayment.linkedLoanTransaction.id}`}
              className="mt-1 block text-sm font-medium text-rose-950 hover:underline"
            >
              {repayment.linkedLoanTransaction.loanNumber}
            </Link>
          </section>
        ) : null}

        {repayment.description ? (
          <section>
            <p className="text-[11px] tracking-[0.14em] text-[#667085] uppercase">
              Description
            </p>
            <p className="mt-1 text-sm text-[#17202a]">{repayment.description}</p>
          </section>
        ) : null}

        {repayment.notes ? (
          <section>
            <p className="text-[11px] tracking-[0.14em] text-[#667085] uppercase">
              Notes
            </p>
            <p className="mt-1 text-sm text-[#667085]">{repayment.notes}</p>
          </section>
        ) : null}

        {proofs.length > 0 ? (
          <section className="space-y-2" data-print-hide>
            <p className="text-[11px] tracking-[0.14em] text-[#667085] uppercase">
              Payment screenshots
            </p>
            <ul className="space-y-1.5">
              {proofs.map((doc, index) => (
                <li key={doc.id}>
                  <Link
                    href={`/p/${slug}/documents/${doc.id}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "border-[#d0ddd8] text-[#063f3a] hover:bg-[#eef7f2]",
                    )}
                  >
                    {proofs.length > 1
                      ? `${index + 1}. ${doc.fileName}`
                      : "View payment screenshot"}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="text-xs text-[#667085]" data-print-hide>
            {repayment.paymentMethod === "CASH"
              ? "Cash payment — no screenshot required."
              : "No payment screenshot attached."}
          </p>
        )}
      </div>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] tracking-[0.14em] text-[#667085] uppercase">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-[#17202a]">{value}</p>
    </div>
  );
}
