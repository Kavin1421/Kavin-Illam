import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getRepaymentBatch } from "@/server/loans/service";

export const metadata: Metadata = {
  title: "Multi-return batch",
};

export default async function LoanRepaymentBatchPage({
  params,
}: {
  params: Promise<{ slug: string; batchId: string }>;
}) {
  const { slug, batchId } = await params;
  const { facility, totalAmount, items, repaymentBatchId } =
    await getRepaymentBatch(slug, batchId);

  const closedCount = items.filter((row) => row.debitClosed).length;
  const first = items[0];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center gap-2" data-print-hide>
        <Link
          href={`/p/${slug}/loans`}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "border-white/20 bg-white/5 text-white",
          )}
        >
          Ledger
        </Link>
      </div>

      <article className="overflow-hidden rounded-[28px] border border-[#d7e4df] bg-white shadow-[0_24px_60px_rgba(2,44,34,0.12)]">
        <div className="space-y-6 px-5 py-7 sm:px-8 sm:py-9">
          <header className="space-y-2">
            <p className="text-[11px] tracking-[0.16em] text-[#667085] uppercase">
              Home loan · multi-return batch
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-[#063f3a]">
              {formatInrFromPaise(totalAmount)} returned
            </h1>
            <p className="text-sm text-[#667085]">
              {items.length} repayment{items.length === 1 ? "" : "s"} ·{" "}
              {closedCount} diversion{closedCount === 1 ? "" : "s"} fully closed
              {facility.lenderName ? ` · ${facility.lenderName}` : ""}
            </p>
            <p className="font-mono text-xs text-slate-400">
              Batch {repaymentBatchId}
            </p>
          </header>

          <section className="grid gap-3 rounded-2xl border border-[#e2e8e5] bg-[#f8faf9] px-4 py-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-[11px] tracking-[0.12em] text-[#667085] uppercase">
                Date
              </p>
              <p className="mt-1 font-medium text-[#17202a]">
                {first ? formatDate(first.transactionDate) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.12em] text-[#667085] uppercase">
                Method
              </p>
              <p className="mt-1 font-medium text-[#17202a]">
                {first?.paymentMethod?.replaceAll("_", " ") || "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.12em] text-[#667085] uppercase">
                Reference
              </p>
              <p className="mt-1 font-medium text-[#17202a]">
                {first?.referenceNumber || "—"}
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[#063f3a]">
              Allocation audit
            </h2>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
              {items.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/p/${slug}/loans/${row.id}`}
                        className="font-mono text-xs text-emerald-800 hover:underline"
                      >
                        {row.loanNumber}
                      </Link>
                      {row.linkedDebit ? (
                        <Link
                          href={`/p/${slug}/loans/${row.linkedDebit.id}`}
                          className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-900 uppercase hover:bg-amber-100"
                        >
                          closes {row.linkedDebit.loanNumber}
                        </Link>
                      ) : null}
                      {row.debitClosed ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-800 uppercase">
                          Diversion closed
                        </span>
                      ) : (
                        <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-orange-900 uppercase">
                          Partial ·{" "}
                          {formatInrFromPaise(row.debitOutstanding)} left
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm text-slate-700">
                      {row.description ||
                        row.linkedDebit?.description ||
                        row.linkedDebit?.paidTo ||
                        "Rotational repayment"}
                    </p>
                  </div>
                  <p className="shrink-0 text-lg font-semibold text-emerald-700">
                    +{formatInrFromPaise(row.amount)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>
    </div>
  );
}
