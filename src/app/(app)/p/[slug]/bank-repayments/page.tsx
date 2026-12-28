import type { Metadata } from "next";
import Link from "next/link";

import { EmiScheduleForm } from "@/components/bank-repayments/bank-repayment-forms";
import { FyCertificateDownload } from "@/components/bank-repayments/fy-certificate-download";
import { InterestDerivationPanel } from "@/components/bank-repayments/interest-derivation-panel";
import { VarianceBadge } from "@/components/bank-repayments/variance-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDate, formatDateInput } from "@/lib/dates";
import { formatInrFromPaise, rupeeInputFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import { roleHasPermission } from "@/server/authorization";
import { getBankRepaymentOverview } from "@/server/bank-repayments/service";

export const metadata: Metadata = {
  title: "Bank repayment",
};

function statusClass(status: string): string {
  switch (status) {
    case "PAID":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "DUE":
      return "bg-amber-100 text-amber-900 border-amber-200";
    case "MISSED":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

export default async function BankRepaymentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ year?: string; source?: string; proofs?: string }>;
}) {
  const { slug } = await params;
  const { year, source, proofs } = await searchParams;
  const {
    role,
    facility,
    balances,
    repayments,
    schedule,
    missedCount,
    suggestedEmiPaise,
    nextInstallment,
    reconciliation,
    currentShortfall,
    currentPeriod,
  } = await getBankRepaymentOverview(slug);

  const canCreate = roleHasPermission(role, "LOAN_CREATE");
  const canEdit = roleHasPermission(role, "LOAN_EDIT");

  if (!facility || !balances) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div className="rounded-xl border border-border bg-white p-6 shadow-none sm:p-8">
          <h2 className="mt-2 font-heading text-3xl tracking-tight text-[#2e3f96]">
            Set up Home Loan first
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            Monthly bank EMI tracking attaches to your Home Loan facility.
          </p>
          {canCreate ? (
            <Link
              href={`/p/${slug}/loans/setup`}
              className={cn(
                buttonVariants(),
                "mt-6 h-11 bg-primary px-5 text-white hover:bg-indigo-deep",
              )}
            >
              Create Home Loan
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  const filterYear = year ? Number.parseInt(year, 10) : null;
  const filtered = repayments.filter((row) => {
    if (filterYear && row.periodYear !== filterYear) return false;
    if (source === "LOAN_WALLET" || source === "OWN_FUNDS") {
      if (row.source !== source) return false;
    }
    if (proofs === "1") {
      const count = row.proofDocumentIds?.length || (row.proofDocumentId ? 1 : 0);
      if (count === 0) return false;
    }
    return true;
  });

  const currentPeriodRepayment =
    repayments.find(
      (row) =>
        row.periodYear === currentPeriod.year &&
        row.periodMonth === currentPeriod.month,
    ) ?? null;
  const currentUnpaid = !currentPeriodRepayment;
  const recentSchedule = schedule.slice(-12);

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-page-title">
            Bank repayment
          </h2>
          <p className="text-sm text-muted-foreground">
            Monthly payments to {facility.lenderName || "your bank"} and their proofs
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FyCertificateDownload
            slug={slug}
            defaultFyStartYear={
              currentPeriod.month >= 4
                ? currentPeriod.year
                : currentPeriod.year - 1
            }
          />
          {canEdit && currentShortfall ? (
            <Link
              href={`/p/${slug}/bank-repayments/${currentShortfall.repaymentId}/edit?topUp=1`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "border-amber-300/50 bg-amber-400/10 text-amber-900 hover:bg-amber-400/20",
              )}
            >
              Pay remaining {formatInrFromPaise(currentShortfall.shortfallPaise)}
            </Link>
          ) : null}
          {canCreate && currentUnpaid ? (
            <Link
              href={`/p/${slug}/bank-repayments/new?year=${currentPeriod.year}&month=${currentPeriod.month}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "border-amber-300/50 bg-amber-400/10 text-amber-900 hover:bg-amber-400/20",
              )}
            >
              Mark this month
            </Link>
          ) : null}
          {canCreate ? (
            <Link
              href={`/p/${slug}/bank-repayments/new`}
              className={cn(buttonVariants())}
            >
              Record EMI
            </Link>
          ) : null}
        </div>
      </div>

      {missedCount > 0 ? (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-800">
          <strong className="font-semibold">{missedCount}</strong> month
          {missedCount === 1 ? "" : "s"} missed on the EMI schedule.
        </div>
      ) : null}

      {(reconciliation.shortfallCount > 0 || reconciliation.excessCount > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {reconciliation.shortfallCount > 0 ? (
            <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-900">
              <strong className="font-semibold">
                {reconciliation.shortfallCount}
              </strong>{" "}
              shortfall month
              {reconciliation.shortfallCount === 1 ? "" : "s"} · balance{" "}
              {formatInrFromPaise(reconciliation.totalShortfallPaise)}
            </div>
          ) : null}
          {reconciliation.excessCount > 0 ? (
            <div className="rounded-2xl border border-sky-400/30 bg-sky-400/10 px-4 py-3 text-sm text-sky-900">
              <strong className="font-semibold">
                {reconciliation.excessCount}
              </strong>{" "}
              excess month
              {reconciliation.excessCount === 1 ? "" : "s"} ·{" "}
              {formatInrFromPaise(reconciliation.totalExcessPaise)} over
            </div>
          ) : null}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label={
            nextInstallment?.inMoratorium
              ? "Interest due"
              : "Expected this month"
          }
          value={
            suggestedEmiPaise != null
              ? formatInrFromPaise(suggestedEmiPaise)
              : "—"
          }
          hint={
            nextInstallment
              ? `${nextInstallment.inMoratorium ? "Moratorium · " : ""}Due ${nextInstallment.dueDate} · day ${facility.emiDueDay ?? 12}`
              : facility.emiDueDay
                ? `Due day ${facility.emiDueDay} each month`
                : "Set schedule below"
          }
        />
        <Metric
          label="Loan available"
          value={formatInrFromPaise(balances.available)}
          hint="Wallet balance for loan-funded EMIs"
        />
        <Metric
          label="Bank EMI (wallet)"
          value={formatInrFromPaise(balances.bankRepaidFromWallet)}
          hint="Debited from Home Loan available"
        />
        <Metric
          label="Matched months"
          value={String(reconciliation.matchCount)}
          hint={`${repayments.length} logged · ${reconciliation.shortfallCount} short · ${reconciliation.excessCount} excess`}
        />
      </div>

      {nextInstallment ? (
        <InterestDerivationPanel
          slug={slug}
          expectation={nextInstallment}
          annualRateBps={facility.interestRateBps}
          periodYear={currentPeriod.year}
          periodMonth={currentPeriod.month}
          repaymentId={currentPeriodRepayment?.id ?? null}
          paidPaise={currentPeriodRepayment?.amount ?? null}
          varianceStatus={currentPeriodRepayment?.varianceStatus ?? null}
          variancePaise={currentPeriodRepayment?.variancePaise ?? null}
          surface="dark"
        />
      ) : null}

      <section className="overflow-hidden rounded-xl border border-border bg-white shadow-none">
        <div className="border-b border-slate-100 px-4 py-4 sm:px-5">
          <h3 className="text-lg font-semibold text-[#2e3f96]">EMI schedule</h3>
          <p className="text-sm text-slate-500">
            Paid / due / missed months from your start date.
          </p>
        </div>
        {recentSchedule.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 px-4 py-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 sm:px-5">
            {recentSchedule.map((row) => {
              const label = new Date(
                Date.UTC(row.year, row.month - 1, 15),
              ).toLocaleString("en-IN", {
                month: "short",
                year: "2-digit",
                timeZone: "Asia/Kolkata",
              });
              const inner = (
                <div
                  className={cn(
                    "rounded-xl border px-3 py-3 text-center",
                    statusClass(row.status),
                  )}
                >
                  <p className="text-xs font-semibold">{label}</p>
                  <p className="mt-1 text-[10px]">
                    {row.status}
                  </p>
                </div>
              );
              return row.repaymentId ? (
                <Link
                  key={`${row.year}-${row.month}`}
                  href={`/p/${slug}/bank-repayments/${row.repaymentId}`}
                >
                  {inner}
                </Link>
              ) : canCreate &&
                (row.status === "DUE" || row.status === "MISSED") ? (
                <Link
                  key={`${row.year}-${row.month}`}
                  href={`/p/${slug}/bank-repayments/new?year=${row.year}&month=${row.month}`}
                >
                  {inner}
                </Link>
              ) : (
                <div key={`${row.year}-${row.month}`}>{inner}</div>
              );
            })}
          </div>
        ) : (
          <p className="px-5 py-6 text-sm text-slate-500">
            Set expected EMI, due day, and start month to unlock the schedule
            grid.
          </p>
        )}
        {canEdit ? (
          <div className="border-t border-slate-100 px-4 py-5 sm:px-5">
            <EmiScheduleForm
              slug={slug}
              suggestedEmiPaise={suggestedEmiPaise}
              nextInstallmentHint={
                nextInstallment
                  ? nextInstallment.inMoratorium
                    ? "interest only on credited principal"
                    : "reducing-balance EMI after moratorium"
                  : null
              }
              initial={{
                expectedEmiRupees:
                  facility.expectedEmiAmount != null
                    ? rupeeInputFromPaise(facility.expectedEmiAmount)
                    : "",
                emiDueDay:
                  facility.emiDueDay != null
                    ? String(facility.emiDueDay)
                    : "12",
                emiStartYear:
                  facility.emiStartYear != null
                    ? String(facility.emiStartYear)
                    : "2026",
                emiStartMonth:
                  facility.emiStartMonth != null
                    ? String(facility.emiStartMonth)
                    : "12",
                moratoriumEnabled: Boolean(facility.moratoriumEnabled),
                moratoriumStartDate: facility.moratoriumStartDate
                  ? formatDateInput(facility.moratoriumStartDate)
                  : "2026-11-16",
                moratoriumEndDate: facility.moratoriumEndDate
                  ? formatDateInput(facility.moratoriumEndDate)
                  : "2027-12-11",
              }}
            />
          </div>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-white shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
          <div>
            <h3 className="text-lg font-semibold text-[#2e3f96]">
              Installments
            </h3>
            <p className="text-sm text-slate-500">
              One payment per month with optional screenshots.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              href={`/p/${slug}/bank-repayments`}
              active={!year && !source && proofs !== "1"}
              label="All"
            />
            <FilterChip
              href={`/p/${slug}/bank-repayments?source=OWN_FUNDS`}
              active={source === "OWN_FUNDS"}
              label="Own funds"
            />
            <FilterChip
              href={`/p/${slug}/bank-repayments?source=LOAN_WALLET`}
              active={source === "LOAN_WALLET"}
              label="Loan wallet"
            />
            <FilterChip
              href={`/p/${slug}/bank-repayments?proofs=1`}
              active={proofs === "1"}
              label="With proofs"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No installments match these filters.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((row) => {
              const proofCount =
                row.proofDocumentIds?.length || (row.proofDocumentId ? 1 : 0);
              const period = new Date(
                Date.UTC(row.periodYear, row.periodMonth - 1, 15),
              ).toLocaleString("en-IN", {
                month: "short",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              });
              return (
                <li key={row.id}>
                  <Link
                    href={`/p/${slug}/bank-repayments/${row.id}`}
                    className="flex flex-col gap-3 px-4 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {period}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            row.source === "LOAN_WALLET"
                              ? "bg-rose-50 text-rose-800"
                              : "bg-emerald-50 text-emerald-800",
                          )}
                        >
                          {row.source === "LOAN_WALLET"
                            ? "Loan wallet"
                            : "Own funds"}
                        </span>
                        {proofCount > 0 ? (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                            {proofCount} proof{proofCount === 1 ? "" : "s"}
                          </span>
                        ) : null}
                        <VarianceBadge
                          status={row.varianceStatus ?? "UNSET"}
                          variancePaise={row.variancePaise ?? 0}
                        />
                      </div>
                      <p className="truncate text-sm font-medium text-slate-900">
                        {row.description ||
                          row.referenceNumber ||
                          "Bank EMI payment"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDate(row.transactionDate)}
                        {row.paymentMethod
                          ? ` · ${row.paymentMethod.replaceAll("_", " ")}`
                          : ""}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-semibold tracking-tight text-slate-900">
                      {formatInrFromPaise(row.amount)}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function FilterChip({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-full px-3 py-1 text-xs font-medium transition",
        active
          ? "bg-[#2e3f96] text-white"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200",
      )}
    >
      {label}
    </Link>
  );
}

function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="surface-card min-w-0 p-4 first:border-indigo first:bg-indigo first:text-white sm:p-5">
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 font-heading font-tabular text-[clamp(1.25rem,2.4vw,1.875rem)] leading-tight font-semibold tracking-tight break-words">
        {value}
      </p>
      <p className="mt-2 text-xs leading-snug opacity-85">{hint}</p>
    </div>
  );
}
