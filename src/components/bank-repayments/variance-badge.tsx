import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { BankRepaymentVarianceStatus } from "@/server/bank-repayments/types";

export function varianceBadgeClass(status: BankRepaymentVarianceStatus | string) {
  switch (status) {
    case "MATCH":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "SHORTFALL":
      return "bg-amber-50 text-amber-900 border-amber-200";
    case "EXCESS":
      return "bg-sky-50 text-sky-900 border-sky-200";
    default:
      return "bg-slate-50 text-slate-600 border-slate-200";
  }
}

export function varianceBadgeLabel(
  status: BankRepaymentVarianceStatus | string,
  variancePaise = 0,
): string {
  const absPaise = Math.round(Math.abs(variancePaise));
  switch (status) {
    case "MATCH":
      return "Match";
    case "SHORTFALL":
      return `Balance ${formatInrFromPaise(absPaise)}`;
    case "EXCESS":
      return `Excess ${formatInrFromPaise(absPaise)}`;
    default:
      return "No expected EMI";
  }
}

export function VarianceBadge({
  status,
  variancePaise = 0,
  className,
}: {
  status: BankRepaymentVarianceStatus | string;
  variancePaise?: number;
  className?: string;
}) {
  if (status === "UNSET") return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
        varianceBadgeClass(status),
        className,
      )}
    >
      {varianceBadgeLabel(status, variancePaise)}
    </span>
  );
}
