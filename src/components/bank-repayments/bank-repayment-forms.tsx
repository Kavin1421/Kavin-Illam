"use client";

import { useActionState, useMemo, useState } from "react";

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
import { MAX_BANK_REPAYMENT_PROOFS } from "@/validators/bank-repayments";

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
  initial,
}: {
  slug: string;
  initial?: {
    expectedEmiRupees?: string;
    emiDueDay?: string;
    emiStartYear?: string;
    emiStartMonth?: string;
  };
}) {
  const action = updateEmiScheduleAction.bind(null, slug);
  const [state, formAction, pending] = useActionState(action, initialState);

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
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="expectedEmiRupees" className={paperLabel}>
            Expected EMI (₹)
          </Label>
          <Input
            id="expectedEmiRupees"
            name="expectedEmiRupees"
            defaultValue={initial?.expectedEmiRupees ?? ""}
            inputMode="decimal"
            placeholder="45000"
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
            defaultValue={initial?.emiDueDay ?? ""}
            inputMode="numeric"
            placeholder="5"
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="emiStartMonth" className={paperLabel}>
            Start month
          </Label>
          <select
            id="emiStartMonth"
            name="emiStartMonth"
            defaultValue={initial?.emiStartMonth ?? ""}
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
            Start year
          </Label>
          <Input
            id="emiStartYear"
            name="emiStartYear"
            defaultValue={initial?.emiStartYear ?? ""}
            inputMode="numeric"
            placeholder="2026"
            className={paperInput}
          />
        </div>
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
  repaymentId,
  sourceLocked,
  existingProofCount = 0,
  initial,
}: {
  slug: string;
  cloudinaryReady: boolean;
  availablePaise: number;
  expectedEmiPaise?: number | null;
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
  const [amountRupees, setAmountRupees] = useState(
    initial?.amountRupees ??
      (expectedEmiPaise != null ? rupeeInputFromPaise(expectedEmiPaise) : ""),
  );

  const canUseWallet = useMemo(() => {
    try {
      const amount = paiseFromRupeeString(amountRupees || "0");
      return amount > 0 && amount <= availablePaise;
    } catch {
      return false;
    }
  }, [amountRupees, availablePaise]);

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

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="periodMonth" className={paperLabel}>
            Period month
          </Label>
          {repaymentId ? (
            <input
              type="hidden"
              name="periodMonth"
              value={initial?.periodMonth ?? ""}
            />
          ) : null}
          <select
            id="periodMonth"
            name={repaymentId ? undefined : "periodMonth"}
            required
            disabled={Boolean(repaymentId)}
            defaultValue={initial?.periodMonth ?? new Date().getMonth() + 1}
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
            <input
              type="hidden"
              name="periodYear"
              value={initial?.periodYear ?? ""}
            />
          ) : null}
          <Input
            id="periodYear"
            name={repaymentId ? undefined : "periodYear"}
            required
            disabled={Boolean(repaymentId)}
            defaultValue={initial?.periodYear ?? new Date().getFullYear()}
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
            onChange={(event) => setAmountRupees(event.target.value)}
            className={paperInput}
          />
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
