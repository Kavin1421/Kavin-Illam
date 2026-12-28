import type { Metadata } from "next";
import Link from "next/link";
import {
  Plus,
} from "lucide-react";

import { MetricCard } from "@/components/dashboard/metric-card";
import { ContractSplitMark } from "@/components/finance/contract-split-mark";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import { roleHasPermission } from "@/server/authorization";
import { listTransactions } from "@/server/finance/transactions";

export const metadata: Metadata = {
  title: "Finance",
};

function statusTone(status: string) {
  switch (status) {
    case "PAID":
    case "APPROVED":
      return "border-transparent bg-success/10 text-success";
    case "PENDING":
    case "PARTIALLY_PAID":
      return "border-warning/30 bg-warning/15 text-warning";
    case "REJECTED":
    case "CANCELLED":
      return "border-destructive/30 bg-destructive/15 text-destructive";
    default:
      return "border-border bg-muted text-muted-white";
  }
}

function amountTone(type: string, direction: string) {
  if (type === "INCOME" || direction === "IN") return "text-mint";
  if (type === "REFUND") return "text-cyan";
  return "text-foreground";
}

export default async function FinancePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { role, transactions, totals, sharedTotals } =
    await listTransactions(slug);
  const canCreate = roleHasPermission(role, "FINANCE_CREATE");
  const canEdit = roleHasPermission(role, "FINANCE_EDIT");
  const pendingCount = transactions.filter((tx) => tx.status === "PENDING").length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h2 className="text-page-title">Finance</h2>
          <p className="text-lede max-w-2xl">
            Shared totals
            exclude private expenses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/p/${slug}/finance/accounts`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Accounts
          </Link>
          <Link
            href={`/p/${slug}/advances`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Advances
          </Link>
          {canCreate ? (
            <Link
              href={`/p/${slug}/finance/new`}
              className={cn(buttonVariants())}
            >
              <Plus className="size-4" />
              Add transaction
            </Link>
          ) : null}
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total spent (your view)"
          paise={totals.totalExpenses}
        />
        <MetricCard
          label="Income (your view)"
          paise={totals.totalIncome}
        />
        <MetricCard
          label="Shared project expenses"
          paise={sharedTotals.totalExpenses}
          hint="Visible to collaborators"
        />
        <MetricCard
          label="Advances (authorized)"
          paise={totals.totalAdvances}
          hint={pendingCount > 0 ? `${pendingCount} pending in ledger` : undefined}
        />
      </section>

      <section className="surface-card flex flex-wrap items-center gap-3 rounded-2xl p-3 sm:p-4">
        <div className="flex flex-wrap gap-2 text-xs">
          {["All", "Expense", "Income", "Advance", "Pending"].map((label) => (
            <span
              key={label}
              className={cn(
                "rounded-full border px-3 py-1.5",
                label === "All"
                  ? "border-cta/40 bg-cta/15 text-mint"
                  : "border-border bg-muted text-muted-white",
              )}
            >
              {label}
            </span>
          ))}
        </div>
        {canCreate ? (
          <Link
            href={`/p/${slug}/finance/new`}
            className={cn(buttonVariants({ size: "sm" }), "ml-auto")}
          >
            Add
          </Link>
        ) : null}
      </section>

      {transactions.length === 0 ? (
        <div className="surface-card rounded-2xl px-6 py-14 text-center">
          <p className="font-heading text-xl text-foreground">No transactions yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-white">
            Your construction expenses will appear here once the first payment
            is recorded.
          </p>
          {canCreate ? (
            <Link
              href={`/p/${slug}/finance/new`}
              className={cn(buttonVariants(), "mt-5")}
            >
              Add first transaction
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <div className="surface-card hidden overflow-hidden rounded-2xl md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted-white">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Number</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Visibility</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="border-b border-border transition-ki-fast last:border-0 hover:bg-muted"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/p/${slug}/finance/${tx.id}`}
                        className="font-medium text-foreground hover:text-mint"
                      >
                        {formatDate(tx.transactionDate)}
                      </Link>
                      {canEdit ? (
                        <Link
                          href={`/p/${slug}/finance/${tx.id}/edit`}
                          className="mt-1 block text-xs text-mint hover:text-mint-light"
                        >
                          Edit
                        </Link>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-white">
                      {tx.transactionNumber}
                    </td>
                    <td className="px-4 py-3 text-muted-white">
                      <span className="text-muted-foreground">{tx.type}</span>
                      <ContractSplitMark row={tx} />
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {tx.category?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={statusTone(tx.status)}>{tx.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className="border-border text-muted-white"
                      >
                        {tx.visibility.replaceAll("_", " ")}
                      </Badge>
                    </td>
                    <td
                      className={cn(
                        "px-4 py-3 text-right font-tabular font-semibold",
                        amountTone(tx.type, tx.direction),
                      )}
                    >
                      {formatInrFromPaise(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 md:hidden">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="surface-card rounded-2xl p-4"
              >
                <Link
                  href={`/p/${slug}/finance/${tx.id}`}
                  className="block transition-ki-fast"
                >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "font-tabular text-lg font-semibold",
                        amountTone(tx.type, tx.direction),
                      )}
                    >
                      {formatInrFromPaise(tx.amount)}
                    </p>
                    <p className="mt-1 truncate text-sm text-foreground">
                      {tx.category?.name ?? tx.type}
                    </p>
                    <p className="text-xs text-muted-white">
                      {formatDate(tx.transactionDate)} · {tx.transactionNumber}
                    </p>
                    <ContractSplitMark row={tx} />
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge className={statusTone(tx.status)}>{tx.status}</Badge>
                    <Badge
                      variant="outline"
                      className="border-border text-muted-white"
                    >
                      {tx.visibility.replaceAll("_", " ")}
                    </Badge>
                  </div>
                </div>
                </Link>
                {canEdit ? (
                  <Link
                    href={`/p/${slug}/finance/${tx.id}/edit`}
                    className="mt-3 inline-block text-xs text-mint hover:text-mint-light"
                  >
                    Edit
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
