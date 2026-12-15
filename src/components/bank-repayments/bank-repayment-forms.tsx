"use client";

import { useActionState, useMemo, useState } from "react";

import {
  varianceBadgeClass,
  varianceBadgeLabel,
} from "@/components/bank-repayments/variance-badge";
import { PaymentProofUpload } from "@/components/finance/payment-proof-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatInrFromPaise,
  paiseFromRupeeString,
  rupeeInputFromPaise,
} from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  createBankRepaymentAction,
  updateBankRepaymentAction,
  updateEmiScheduleAction,
  type BankRepaymentActionState,
} from "@/server/bank-repayments/actions";
import {
  classifyVariance,
  computeInstallmentExpectation,
  dueDateForPeriod,
  type BankRepaymentAccrualContext,
  type InstallmentExpectation,
} from "@/server/bank-repayments/emi";
import { MAX_BANK_REPAYMENT_PROOFS } from "@/validators/bank-repayments";

function expectationFromAccrual(
  accrual: BankRepaymentAccrualContext,
  periodYear: number,
  periodMonth: number,
): InstallmentExpectation | null {
  const dueDate = dueDateForPeriod(periodYear, periodMonth, accrual.dueDay);
  const computed = computeInstallmentExpectation({
    credits: accrual.credits,
    annualRateBps: accrual.annualRateBps,
    rateSchedule: accrual.rateSchedule,
    tenureMonths: accrual.tenureMonths,
    dueDate,
    dueDay: accrual.dueDay,
    moratoriumEnabled: accrual.moratoriumEnabled,
    moratoriumStartDate: accrual.moratoriumStartDate,
    moratoriumEndDate: accrual.moratoriumEndDate,
  });
  if (!computed) return null;
  if (
    accrual.expectedOverridePaise != null &&
    accrual.expectedOverridePaise > 0
  ) {
    return { ...computed, expectedPaise: accrual.expectedOverridePaise };
  }
  return computed;
}

const initialState: BankRepaymentActionState = {};

const paperLabel = "text-sm font-semibold text-slate-700";
const paperInput =
  "h-11 border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 shadow-none focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20";
const paperSelect =
  "h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition focus-visible:border-emerald-500 focus-visible:ring-[3px] focus-visible:ring-emerald-500/20";
const paperTextarea =
  "min-h-[88px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus-visible:border-emerald-500 focus-visible:ring-[3px] focus-visible:ring-emerald-500/20";
const paperButton =
  "h-11 bg-emerald-700 px-5 text-white hover:bg-emerald-800";

const METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "UPI",
  "NEFT",
  "RTGS",
  "IMPS",
  "CHEQUE",
  "CARD",
  "OTHER",
] as const;

export function EmiScheduleForm({
  slug,
  suggestedEmiPaise,
  nextInstallmentHint,
  initial,
}: {
  slug: string;
  suggestedEmiPaise?: number | null;
  nextInstallmentHint?: string | null;
  initial?: {
    expectedEmiRupees?: string;
    emiDueDay?: string;
    emiStartYear?: string;
    emiStartMonth?: string;
    moratoriumEnabled?: boolean;
    moratoriumStartDate?: string;
    moratoriumEndDate?: string;
  };
}) {
  const action = updateEmiScheduleAction.bind(null, slug);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [expectedEmiRupees, setExpectedEmiRupees] = useState(
    initial?.expectedEmiRupees ?? "",
  );
  const [moratoriumEnabled, setMoratoriumEnabled] = useState(
    Boolean(initial?.moratoriumEnabled),
  );

  return (
    <form action={formAction} className="space-y-4 text-slate-900">
      {state.error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {state.success}
        </p>
      ) : null}
      {suggestedEmiPaise != null ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-100 bg-sky-50/80 px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-sky-800 uppercase">
              This month expected
            </p>
            <p className="mt-1 text-sm text-sky-950">
              ≈ {formatInrFromPaise(suggestedEmiPaise)}
              {nextInstallmentHint ? ` · ${nextInstallmentHint}` : null}
            </p>
            <p className="mt-1 text-xs text-sky-800/80">
              Daily interest on credited disbursements (365-day year). Leave
              override blank to use this amount.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-9 border-sky-200 bg-white text-sky-900 hover:bg-sky-50"
            onClick={() =>
              setExpectedEmiRupees(rupeeInputFromPaise(suggestedEmiPaise))
            }
          >
            Use as override
          </Button>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          Record Home Loan disbursements and set interest rate to unlock daily
          interest for the next due date.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="expectedEmiRupees" className={paperLabel}>
            Manual override (₹, optional)
          </Label>
          <Input
            id="expectedEmiRupees"
            name="expectedEmiRupees"
            value={expectedEmiRupees}
            onChange={(event) => setExpectedEmiRupees(event.target.value)}
            inputMode="decimal"
            placeholder="Leave blank for auto interest"
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="emiDueDay" className={paperLabel}>
            Due day (1–28)
          </Label>
          <Input
            id="emiDueDay"
            name="emiDueDay"
            defaultValue={initial?.emiDueDay ?? "12"}
            inputMode="numeric"
            placeholder="12"
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="emiStartMonth" className={paperLabel}>
            Schedule start month
          </Label>
          <select
            id="emiStartMonth"
            name="emiStartMonth"
            defaultValue={initial?.emiStartMonth ?? "12"}
            className={paperSelect}
          >
            <option value="">—</option>
            {Array.from({ length: 12 }, (_, index) => {
              const value = String(index + 1);
              const label = new Date(2026, index, 1).toLocaleString("en-IN", {
                month: "long",
              });
              return (
                <option key={value} value={value}>
                  {label}
                </option>
              );
            })}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="emiStartYear" className={paperLabel}>
            Schedule start year
          </Label>
          <Input
            id="emiStartYear"
            name="emiStartYear"
            defaultValue={initial?.emiStartYear ?? "2026"}
            inputMode="numeric"
            placeholder="2026"
            className={paperInput}
          />
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-4">
        <label className="flex items-start gap-3 text-sm text-slate-800">
          <input
            type="checkbox"
            name="moratoriumEnabled"
            value="on"
            checked={moratoriumEnabled}
            onChange={(event) => setMoratoriumEnabled(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300"
          />
          <span>
            <span className="font-semibold">Moratorium (interest only)</span>
            <span className="mt-1 block text-xs text-slate-500">
              No principal during this window. Shorten the end date anytime to
              cut moratorium early.
            </span>
          </span>
        </label>
        {moratoriumEnabled ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="moratoriumStartDate" className={paperLabel}>
                Moratorium from
              </Label>
              <Input
                id="moratoriumStartDate"
                name="moratoriumStartDate"
                type="date"
                defaultValue={initial?.moratoriumStartDate ?? "2026-11-16"}
                className={paperInput}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="moratoriumEndDate" className={paperLabel}>
                Moratorium until
              </Label>
              <Input
                id="moratoriumEndDate"
                name="moratoriumEndDate"
                type="date"
                defaultValue={initial?.moratoriumEndDate ?? "2027-12-11"}
                className={paperInput}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-amber-900">
                <input
                  type="checkbox"
                  name="endMoratoriumToday"
                  value="on"
                  className="h-4 w-4 rounded border-amber-300"
                />
                End moratorium today (cuts the window short)
              </label>
            </div>
          </div>
        ) : null}
      </div>

      <Button type="submit" disabled={pending} className={paperButton}>
        {pending ? "Saving…" : "Save EMI schedule"}
      </Button>
    </form>
  );
}

export function BankRepaymentForm({
  slug,
  cloudinaryReady,
  availablePaise,
  expectedEmiPaise,
  accrual,
  serverExpectation = null,
  repaymentId,
  sourceLocked,
  existingProofCount = 0,
  initial,
}: {
  slug: string;
  cloudinaryReady: boolean;
  availablePaise: number;
  expectedEmiPaise?: number | null;
  accrual?: BankRepaymentAccrualContext | null;
  /** Server-computed expectation for the initial period (Canara-accurate). */
  serverExpectation?: InstallmentExpectation | null;
  repaymentId?: string;
  sourceLocked?: boolean;
  existingProofCount?: number;
  initial?: {
    periodYear?: number;
    periodMonth?: number;
    amountRupees?: string;
    transactionDate?: string;
    source?: "LOAN_WALLET" | "OWN_FUNDS";
    paymentMethod?: string | null;
    referenceNumber?: string | null;
    description?: string | null;
    notes?: string | null;
    principalPortionRupees?: string;
    interestPortionRupees?: string;
    bankDemandRupees?: string;
  };
}) {
  const action = repaymentId
    ? updateBankRepaymentAction.bind(null, slug, repaymentId)
    : createBankRepaymentAction.bind(null, slug);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [source, setSource] = useState<"LOAN_WALLET" | "OWN_FUNDS">(
    initial?.source ?? "OWN_FUNDS",
  );
  const [paymentMethod, setPaymentMethod] = useState(
    initial?.paymentMethod ?? "BANK_TRANSFER",
  );
  const [periodMonth, setPeriodMonth] = useState(
    initial?.periodMonth ?? new Date().getMonth() + 1,
  );
  const [periodYear, setPeriodYear] = useState(
    initial?.periodYear ?? new Date().getFullYear(),
  );
  const [amountDirty, setAmountDirty] = useState(Boolean(repaymentId));
  const [manualAmountRupees, setManualAmountRupees] = useState(
    initial?.amountRupees ?? "",
  );

  const periodExpectation = useMemo(() => {
    const initialYear = initial?.periodYear;
    const initialMonth = initial?.periodMonth;
    if (
      serverExpectation &&
      initialYear === periodYear &&
      initialMonth === periodMonth
    ) {
      return serverExpectation;
    }
    if (!accrual) return null;
    return expectationFromAccrual(accrual, periodYear, periodMonth);
  }, [
    accrual,
    periodYear,
    periodMonth,
    serverExpectation,
    initial?.periodYear,
    initial?.periodMonth,
  ]);

  const resolvedExpectedPaise =
    periodExpectation?.expectedPaise ?? expectedEmiPaise ?? null;

  const autoAmountRupees =
    resolvedExpectedPaise != null
      ? rupeeInputFromPaise(resolvedExpectedPaise)
      : "";
  const amountRupees =
    amountDirty || repaymentId ? manualAmountRupees : autoAmountRupees;

  const canUseWallet = useMemo(() => {
    try {
      const amount = paiseFromRupeeString(amountRupees || "0");
      return amount > 0 && amount <= availablePaise;
    } catch {
      return false;
    }
  }, [amountRupees, availablePaise]);

  const liveVariance = useMemo(() => {
    if (resolvedExpectedPaise == null) return null;
    try {
      const amount = paiseFromRupeeString(amountRupees || "0");
      if (amount <= 0) return null;
      return classifyVariance(amount, resolvedExpectedPaise);
    } catch {
      return null;
    }
  }, [amountRupees, resolvedExpectedPaise]);

  const remainingSlots = Math.max(
    0,
    MAX_BANK_REPAYMENT_PROOFS - existingProofCount,
  );

  return (
    <form action={formAction} className="space-y-6 text-slate-900">
      {state.error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}

      {periodExpectation ? (
        <div className="rounded-2xl border border-sky-100 bg-sky-50/80 px-4 py-3">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-sky-800 uppercase">
            Auto calculated · due {periodExpectation.dueDate}
          </p>
          <p className="mt-1 text-lg font-semibold text-sky-950">
            {formatInrFromPaise(periodExpectation.expectedPaise)}
            <span className="ml-2 text-xs font-medium text-sky-800/80">
              {periodExpectation.inMoratorium
                ? "interest only (moratorium)"
                : "EMI after moratorium"}
            </span>
          </p>
          <p className="mt-1 text-xs text-sky-800/80">
            {periodExpectation.periodStart} → {periodExpectation.periodEnd}
          </p>
          {periodExpectation.segments.length > 0 ? (
            <ul className="mt-2 space-y-1 border-t border-sky-100 pt-2">
              {periodExpectation.segments.map((seg) => (
                <li
                  key={`${seg.fromDate}-${seg.toDate}-${seg.principalPaise}-${seg.annualRateBps}`}
                  className="flex justify-between gap-3 text-xs text-sky-900"
                >
                  <span>
                    {formatInrFromPaise(seg.principalPaise)} · {seg.days}d ·{" "}
                    {(seg.annualRateBps / 100).toFixed(2)}% ({seg.fromDate} →{" "}
                    {seg.toDate})
                  </span>
                  <span className="font-semibold">
                    {formatInrFromPaise(seg.interestPaise)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {!repaymentId && resolvedExpectedPaise != null ? (
            <button
              type="button"
              className="mt-2 text-xs font-semibold text-sky-900 underline"
              onClick={() => {
                setManualAmountRupees(
                  rupeeInputFromPaise(resolvedExpectedPaise),
                );
                setAmountDirty(false);
              }}
            >
              Fill amount with calculated value
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="periodMonth" className={paperLabel}>
            Period month
          </Label>
          {repaymentId ? (
            <input type="hidden" name="periodMonth" value={periodMonth} />
          ) : null}
          <select
            id="periodMonth"
            name={repaymentId ? undefined : "periodMonth"}
            required
            disabled={Boolean(repaymentId)}
            value={periodMonth}
            onChange={(event) => {
              setPeriodMonth(Number.parseInt(event.target.value, 10));
              if (!repaymentId) setAmountDirty(false);
            }}
            className={cn(paperSelect, repaymentId && "disabled:bg-slate-100")}
          >
            {Array.from({ length: 12 }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                {new Date(2026, index, 1).toLocaleString("en-IN", {
                  month: "long",
                })}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="periodYear" className={paperLabel}>
            Period year
          </Label>
          {repaymentId ? (
            <input type="hidden" name="periodYear" value={periodYear} />
          ) : null}
          <Input
            id="periodYear"
            name={repaymentId ? undefined : "periodYear"}
            required
            disabled={Boolean(repaymentId)}
            value={periodYear}
            onChange={(event) => {
              const next = Number.parseInt(event.target.value, 10);
              if (Number.isFinite(next)) {
                setPeriodYear(next);
                if (!repaymentId) setAmountDirty(false);
              }
            }}
            inputMode="numeric"
            className={cn(paperInput, repaymentId && "disabled:bg-slate-100")}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="amountRupees" className={paperLabel}>
            Amount paid (₹)
          </Label>
          <Input
            id="amountRupees"
            name="amountRupees"
            required
            inputMode="decimal"
            value={amountRupees}
            onChange={(event) => {
              setAmountDirty(true);
              setManualAmountRupees(event.target.value);
            }}
            className={paperInput}
          />
          {resolvedExpectedPaise != null ? (
            <p className="text-xs text-slate-500">
              Expected {formatInrFromPaise(resolvedExpectedPaise)}. Any amount
              is allowed — shortfall / excess is tracked for reconciliation.
            </p>
          ) : null}
          {liveVariance && liveVariance.varianceStatus !== "UNSET" ? (
            <p
              className={cn(
                "inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold",
                varianceBadgeClass(liveVariance.varianceStatus),
              )}
            >
              {varianceBadgeLabel(
                liveVariance.varianceStatus,
                liveVariance.variancePaise,
              )}
            </p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="transactionDate" className={paperLabel}>
            Payment date
          </Label>
          <Input
            id="transactionDate"
            name="transactionDate"
            type="date"
            required
            defaultValue={initial?.transactionDate ?? ""}
            className={paperInput}
          />
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label className={paperLabel}>Paid from</Label>
          <input type="hidden" name="source" value={source} />
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={sourceLocked}
              onClick={() => setSource("OWN_FUNDS")}
              className={cn(
                "rounded-xl border px-3 py-3 text-left text-sm transition",
                source === "OWN_FUNDS"
                  ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                  : "border-slate-200 bg-white text-slate-700",
              )}
            >
              <span className="block font-semibold">Own funds</span>
              <span className="mt-1 block text-xs opacity-80">
                Log only — Home Loan available unchanged.
              </span>
            </button>
            <button
              type="button"
              disabled={sourceLocked}
              onClick={() => setSource("LOAN_WALLET")}
              className={cn(
                "rounded-xl border px-3 py-3 text-left text-sm transition",
                source === "LOAN_WALLET"
                  ? "border-rose-300 bg-rose-50 text-rose-950"
                  : "border-slate-200 bg-white text-slate-700",
              )}
            >
              <span className="block font-semibold">Home Loan wallet</span>
              <span className="mt-1 block text-xs opacity-80">
                Debits available ({formatInrFromPaise(availablePaise)}).
              </span>
            </button>
          </div>
          {!sourceLocked && canUseWallet && source === "OWN_FUNDS" ? (
            <p className="text-xs text-slate-500">
              This amount fits in the loan wallet if you prefer to pay from
              Home Loan funds.
            </p>
          ) : null}
          {source === "LOAN_WALLET" && !canUseWallet && !sourceLocked ? (
            <p className="text-xs text-rose-700">
              Amount exceeds available loan wallet balance.
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="paymentMethod" className={paperLabel}>
            Method
          </Label>
          <select
            id="paymentMethod"
            name="paymentMethod"
            className={paperSelect}
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value)}
          >
            {METHODS.map((method) => (
              <option key={method} value={method}>
                {method.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="referenceNumber" className={paperLabel}>
            Reference / UTR
          </Label>
          <Input
            id="referenceNumber"
            name="referenceNumber"
            defaultValue={initial?.referenceNumber ?? ""}
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="principalPortionRupees" className={paperLabel}>
            Principal portion (₹, optional)
          </Label>
          <Input
            id="principalPortionRupees"
            name="principalPortionRupees"
            defaultValue={initial?.principalPortionRupees ?? ""}
            inputMode="decimal"
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="interestPortionRupees" className={paperLabel}>
            Interest portion (₹, optional)
          </Label>
          <Input
            id="interestPortionRupees"
            name="interestPortionRupees"
            defaultValue={initial?.interestPortionRupees ?? ""}
            inputMode="decimal"
            className={paperInput}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="bankDemandRupees" className={paperLabel}>
            Bank demand advice (₹, optional)
          </Label>
          <Input
            id="bankDemandRupees"
            name="bankDemandRupees"
            defaultValue={initial?.bankDemandRupees ?? ""}
            inputMode="decimal"
            placeholder="Amount on bank demand / EMI advice"
            className={paperInput}
          />
          <p className="text-xs text-slate-500">
            If the bank’s advice differs from our auto-computed installment,
            enter it here for the statement reconciliation.
          </p>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description" className={paperLabel}>
            Description
          </Label>
          <Input
            id="description"
            name="description"
            defaultValue={initial?.description ?? ""}
            className={paperInput}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="notes" className={paperLabel}>
            Notes
          </Label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={initial?.notes ?? ""}
            className={paperTextarea}
          />
        </div>

        {remainingSlots > 0 || !repaymentId ? (
          <div className="sm:col-span-2 space-y-2">
            {repaymentId && existingProofCount > 0 ? (
              <p className="text-xs text-slate-500">
                {existingProofCount} already attached · up to {remainingSlots}{" "}
                more.
              </p>
            ) : null}
            <PaymentProofUpload
              slug={slug}
              paymentMethod={paymentMethod}
              cloudinaryReady={cloudinaryReady}
              maxFiles={
                repaymentId ? remainingSlots : MAX_BANK_REPAYMENT_PROOFS
              }
              surface="paper"
              required={!repaymentId}
              forceVisible={Boolean(repaymentId)}
            />
          </div>
        ) : (
          <p className="text-xs text-slate-500 sm:col-span-2">
            {existingProofCount}/{MAX_BANK_REPAYMENT_PROOFS} screenshots
            attached (limit reached).
          </p>
        )}
        <input type="hidden" name="visibility" value="PROJECT_SHARED" />
      </div>

      <Button
        type="submit"
        disabled={pending}
        className={cn(paperButton, "w-full sm:w-auto")}
      >
        {pending
          ? "Saving…"
          : repaymentId
            ? "Save changes"
            : "Record bank repayment"}
      </Button>
    </form>
  );
}
