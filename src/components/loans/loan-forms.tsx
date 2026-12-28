"use client";

import { useActionState, useState } from "react";

import { PaymentProofUpload } from "@/components/finance/payment-proof-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  createLoanFacilityAction,
  createLoanTransactionAction,
  updateLoanFacilityAction,
  updateLoanTransactionAction,
  type LoanActionState,
} from "@/server/loans/actions";
import { CANARA_HOME_LOAN } from "@/server/loans/canara-home-loan";
import { MAX_LOAN_PAYMENT_PROOFS } from "@/validators/loans";

const initialState: LoanActionState = {};

/** Light “paper” fields for white loan cards (default Input is dark-shell). */
const paperLabel =
  "text-sm font-semibold text-slate-700";
const paperInput =
  "h-11 border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 shadow-none focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20";
const paperSelect =
  "h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition focus-visible:border-emerald-500 focus-visible:ring-[3px] focus-visible:ring-emerald-500/20";
const paperTextarea =
  "min-h-[96px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus-visible:border-emerald-500 focus-visible:ring-[3px] focus-visible:ring-emerald-500/20";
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

type OpenDiversion = {
  id: string;
  loanNumber: string;
  outstanding: number;
  description?: string | null;
  paidTo?: string | null;
};

export function LoanFacilityForm({
  slug,
  mode,
  initial,
  rateHistory = [],
}: {
  slug: string;
  mode: "create" | "edit";
  initial?: {
    lenderName?: string | null;
    bankCustomerId?: string | null;
    loanAccountNumber?: string | null;
    bankBranch?: string | null;
    sanctionedRupees: string;
    interestRatePercent?: string;
    rateEffectiveFrom?: string;
    tenureMonths?: string;
    notes?: string | null;
  };
  rateHistory?: Array<{
    annualRateBps: number;
    effectiveFrom: string;
    note: string | null;
  }>;
}) {
  const action =
    mode === "create"
      ? createLoanFacilityAction.bind(null, slug)
      : updateLoanFacilityAction.bind(null, slug);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-6 text-slate-900">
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

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="lenderName" className={paperLabel}>
            Lender / bank
          </Label>
          <Input
            id="lenderName"
            name="lenderName"
            defaultValue={initial?.lenderName ?? "Canara Bank"}
            placeholder="Canara Bank"
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bankCustomerId" className={paperLabel}>
            Customer ID
          </Label>
          <Input
            id="bankCustomerId"
            name="bankCustomerId"
            defaultValue={initial?.bankCustomerId ?? "119309919"}
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="loanAccountNumber" className={paperLabel}>
            Account / loan number
          </Label>
          <Input
            id="loanAccountNumber"
            name="loanAccountNumber"
            defaultValue={
              initial?.loanAccountNumber ?? CANARA_HOME_LOAN.accountNumber
            }
            className={paperInput}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="bankBranch" className={paperLabel}>
            Branch
          </Label>
          <Input
            id="bankBranch"
            name="bankBranch"
            defaultValue={initial?.bankBranch ?? "GOVINDAPURAM 1604"}
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sanctionedRupees" className={paperLabel}>
            Sanctioned amount (₹)
          </Label>
          <Input
            id="sanctionedRupees"
            name="sanctionedRupees"
            required
            defaultValue={initial?.sanctionedRupees ?? ""}
            placeholder="5030000"
            inputMode="decimal"
            className={paperInput}
          />
          <p className="text-xs text-slate-500">
            Full bank sanction in rupees, e.g. 5030000 for ₹50,30,000. Suggested
            EMI uses this amount.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="interestRatePercent" className={paperLabel}>
            Interest rate (% p.a.)
          </Label>
          <Input
            id="interestRatePercent"
            name="interestRatePercent"
            defaultValue={initial?.interestRatePercent ?? ""}
            placeholder="7.45"
            inputMode="decimal"
            className={paperInput}
          />
          <p className="text-xs text-slate-500">
            Used with sanctioned amount + tenure for suggested EMI. Rate
            changes are logged with an effective-from date.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rateEffectiveFrom" className={paperLabel}>
            Rate effective from
          </Label>
          <Input
            id="rateEffectiveFrom"
            name="rateEffectiveFrom"
            type="date"
            defaultValue={initial?.rateEffectiveFrom ?? ""}
            className={paperInput}
          />
          <p className="text-xs text-slate-500">
            First day the rate applies. Enter a date without changing the rate
            to correct the effective date of the latest rate.
          </p>
        </div>
        <div className="space-y-2 sm:col-span-2 sm:max-w-xs">
          <Label htmlFor="tenureMonths" className={paperLabel}>
            Tenure (months)
          </Label>
          <Input
            id="tenureMonths"
            name="tenureMonths"
            defaultValue={initial?.tenureMonths ?? ""}
            placeholder="120"
            inputMode="numeric"
            className={paperInput}
          />
          <p className="text-xs text-slate-500">
            Example: 120 months = 10 years.
          </p>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="notes" className={paperLabel}>
            Notes
          </Label>
          <textarea
            id="notes"
            name="notes"
            defaultValue={initial?.notes ?? ""}
            rows={4}
            placeholder="Optional notes about this Home Loan facility"
            className={paperTextarea}
          />
        </div>
        {rateHistory.length > 0 ? (
          <div className="space-y-2 sm:col-span-2">
            <p className={paperLabel}>Rate history</p>
            <ul className="divide-y divide-slate-200 rounded-sm border border-slate-200 text-sm">
              {rateHistory.map((row) => (
                <li
                  key={`${row.effectiveFrom}-${row.annualRateBps}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
                >
                  <span className="font-medium text-slate-900">
                    {(row.annualRateBps / 100).toFixed(2)}% p.a.
                  </span>
                  <span className="text-slate-500">
                    from {row.effectiveFrom}
                    {row.note ? ` · ${row.note}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <Button
        type="submit"
        disabled={pending}
        className={cn(paperButton, "w-full sm:w-auto")}
      >
        {pending
          ? "Saving…"
          : mode === "create"
            ? "Create Home Loan"
            : "Save facility"}
      </Button>
    </form>
  );
}

export function LoanTransactionForm({
  slug,
  openDiversions,
  transactionId,
  initial,
  typeLocked,
  cloudinaryReady = false,
  existingProofCount = 0,
}: {
  slug: string;
  openDiversions: OpenDiversion[];
  transactionId?: string;
  typeLocked?: boolean;
  cloudinaryReady?: boolean;
  /** Already attached screenshots (edit). New uploads fill remaining slots up to max 3. */
  existingProofCount?: number;
  initial?: {
    type?: string;
    amountRupees?: string;
    transactionDate?: string;
    paidTo?: string | null;
    paymentMethod?: string | null;
    referenceNumber?: string | null;
    description?: string | null;
    notes?: string | null;
    linkedDebitId?: string | null;
  };
}) {
  const action = transactionId
    ? updateLoanTransactionAction.bind(null, slug, transactionId)
    : createLoanTransactionAction.bind(null, slug);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [type, setType] = useState(initial?.type ?? "DISBURSEMENT");
  const [paymentMethod, setPaymentMethod] = useState(
    initial?.paymentMethod ?? "",
  );

  return (
    <form action={formAction} className="space-y-6 text-slate-900">
      {state.error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="type" className={paperLabel}>
            Transaction type
          </Label>
          {transactionId || typeLocked ? (
            <>
              <input type="hidden" name="type" value={type} />
              <Input
                id="type"
                value={labelForType(type)}
                disabled
                readOnly
                className={cn(paperInput, "disabled:bg-slate-100 disabled:text-slate-700")}
              />
            </>
          ) : (
            <select
              id="type"
              name="type"
              className={paperSelect}
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="DISBURSEMENT">Disbursement (from bank)</option>
              <option value="DEBIT_CONSTRUCTION">
                Debit · construction purpose
              </option>
              <option value="DEBIT_OTHER">
                Debit · other purpose (rotational)
              </option>
              <option value="CREDIT_REPAYMENT">
                Credit · repay one diversion
              </option>
            </select>
          )}
          {!transactionId ? (
            <p className="text-xs text-slate-500">
              Closing several diversions from one bank return? Use{" "}
              <a
                href={`/p/${slug}/loans/repay`}
                className="font-medium text-emerald-700 underline-offset-2 hover:underline"
              >
                Multi-return
              </a>
              .
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="amountRupees" className={paperLabel}>
            Amount (₹)
          </Label>
          <Input
            id="amountRupees"
            name="amountRupees"
            required
            defaultValue={initial?.amountRupees ?? ""}
            inputMode="decimal"
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transactionDate" className={paperLabel}>
            Date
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

        {!transactionId && type === "CREDIT_REPAYMENT" ? (
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="linkedDebitId" className={paperLabel}>
              Repay against diversion
            </Label>
            <select
              id="linkedDebitId"
              name="linkedDebitId"
              required
              className={paperSelect}
              defaultValue={initial?.linkedDebitId ?? ""}
            >
              <option value="">Select open diversion…</option>
              {openDiversions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.loanNumber} · open ₹
                  {(row.outstanding / 100).toLocaleString("en-IN")}
                  {row.paidTo ? ` · ${row.paidTo}` : ""}
                  {row.description ? ` · ${row.description}` : ""}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="paidTo" className={paperLabel}>
            Paid to / from
          </Label>
          <Input
            id="paidTo"
            name="paidTo"
            defaultValue={initial?.paidTo ?? ""}
            placeholder="Engineer / college / bank"
            className={paperInput}
          />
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
            <option value="">—</option>
            {METHODS.map((method) => (
              <option key={method} value={method}>
                {method.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2 sm:col-span-2">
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
        {(() => {
          const remainingSlots = Math.max(
            0,
            MAX_LOAN_PAYMENT_PROOFS - existingProofCount,
          );
          if (transactionId && remainingSlots <= 0) {
            return (
              <p className="text-xs text-slate-500 sm:col-span-2">
                {existingProofCount}/{MAX_LOAN_PAYMENT_PROOFS} payment
                screenshots attached (limit reached).
              </p>
            );
          }
          return (
            <div className="space-y-2 sm:col-span-2">
              {transactionId && existingProofCount > 0 ? (
                <p className="text-xs text-slate-500">
                  {existingProofCount} already attached · you can add up to{" "}
                  {remainingSlots} more.
                </p>
              ) : null}
              <PaymentProofUpload
                slug={slug}
                paymentMethod={paymentMethod}
                cloudinaryReady={cloudinaryReady}
                maxFiles={
                  transactionId ? remainingSlots : MAX_LOAN_PAYMENT_PROOFS
                }
                surface="paper"
                required={!transactionId}
                forceVisible={Boolean(transactionId)}
              />
            </div>
          );
        })()}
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
            rows={4}
            defaultValue={initial?.notes ?? ""}
            placeholder="Optional notes"
            className={paperTextarea}
          />
        </div>
        <input type="hidden" name="visibility" value="PROJECT_SHARED" />
      </div>

      <Button
        type="submit"
        disabled={pending}
        className={cn(paperButton, "w-full sm:w-auto")}
      >
        {pending
          ? "Saving…"
          : transactionId
            ? "Save changes"
            : "Record transaction"}
      </Button>
    </form>
  );
}

function labelForType(type: string): string {
  switch (type) {
    case "DISBURSEMENT":
      return "Disbursement";
    case "DEBIT_CONSTRUCTION":
      return "Debit · construction";
    case "DEBIT_OTHER":
      return "Debit · other (rotational)";
    case "CREDIT_REPAYMENT":
      return "Credit · repayment";
    default:
      return type;
  }
}
