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
  createMultiLoanRepaymentAction,
  type LoanActionState,
} from "@/server/loans/actions";
import { MAX_LOAN_PAYMENT_PROOFS } from "@/validators/loans";

const initialState: LoanActionState = {};

const paperLabel = "text-sm font-semibold text-slate-700";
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
  transactionDate?: string;
  daysOpen?: number;
};

type AllocationDraft = {
  selected: boolean;
  amountRupees: string;
};

function safePaise(rupees: string): number {
  try {
    const value = paiseFromRupeeString(rupees);
    return value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function LoanMultiRepayForm({
  slug,
  openDiversions,
  cloudinaryReady,
  initialDate,
}: {
  slug: string;
  openDiversions: OpenDiversion[];
  cloudinaryReady: boolean;
  initialDate: string;
}) {
  const action = createMultiLoanRepaymentAction.bind(null, slug);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [drafts, setDrafts] = useState<Record<string, AllocationDraft>>(() => {
    const initial: Record<string, AllocationDraft> = {};
    for (const row of openDiversions) {
      initial[row.id] = {
        selected: false,
        amountRupees: rupeeInputFromPaise(row.outstanding),
      };
    }
    return initial;
  });

  const selectedRows = useMemo(
    () => openDiversions.filter((row) => drafts[row.id]?.selected),
    [openDiversions, drafts],
  );

  const totalPaise = useMemo(
    () =>
      selectedRows.reduce((sum, row) => {
        const draft = drafts[row.id];
        if (!draft) return sum;
        return sum + safePaise(draft.amountRupees);
      }, 0),
    [selectedRows, drafts],
  );

  const allocationsJson = JSON.stringify(
    selectedRows.map((row) => ({
      linkedDebitId: row.id,
      amountRupees: drafts[row.id]?.amountRupees ?? "",
    })),
  );

  function setSelected(id: string, selected: boolean) {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        selected,
        amountRupees:
          prev[id]?.amountRupees ??
          rupeeInputFromPaise(
            openDiversions.find((row) => row.id === id)?.outstanding ?? 0,
          ),
      },
    }));
  }

  function setAmount(id: string, amountRupees: string) {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        selected: prev[id]?.selected ?? true,
        amountRupees,
      },
    }));
  }

  function selectAllFull() {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const row of openDiversions) {
        next[row.id] = {
          selected: true,
          amountRupees: rupeeInputFromPaise(row.outstanding),
        };
      }
      return next;
    });
  }

  function clearAll() {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const id of Object.keys(next)) {
        next[id] = { ...next[id]!, selected: false };
      }
      return next;
    });
  }

  if (openDiversions.length === 0) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        No open rotational diversions to repay right now.
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-6 text-slate-900">
      {state.error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Choose diversions to close
            </h3>
            <p className="text-xs text-slate-500">
              Tick one or more open returns. Amount defaults to full
              outstanding — edit to repay partially.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-slate-300"
              onClick={selectAllFull}
            >
              Close all fully
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearAll}
            >
              Clear
            </Button>
          </div>
        </div>

        <ul className="space-y-2">
          {openDiversions.map((row) => {
            const draft = drafts[row.id];
            const selected = Boolean(draft?.selected);
            const amountPaise = safePaise(draft?.amountRupees ?? "");
            const over = amountPaise > row.outstanding;
            return (
              <li
                key={row.id}
                className={cn(
                  "rounded-xl border bg-white px-3 py-3 transition",
                  selected
                    ? "border-emerald-300 shadow-sm"
                    : "border-slate-200",
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <label className="flex min-w-0 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 rounded border-slate-300"
                      checked={selected}
                      onChange={(event) =>
                        setSelected(row.id, event.target.checked)
                      }
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span className="block font-mono text-xs text-slate-400">
                        {row.loanNumber}
                        {row.daysOpen != null ? ` · ${row.daysOpen}d open` : ""}
                      </span>
                      <span className="block text-sm font-medium text-slate-900">
                        {row.description || row.paidTo || "Rotational diversion"}
                      </span>
                      <span className="block text-xs text-slate-500">
                        Open {formatInrFromPaise(row.outstanding)}
                        {row.paidTo ? ` · ${row.paidTo}` : ""}
                      </span>
                    </span>
                  </label>
                  <div className="w-full space-y-1 sm:w-44">
                    <Label
                      htmlFor={`amount-${row.id}`}
                      className="text-xs text-slate-600"
                    >
                      Repay (₹)
                    </Label>
                    <Input
                      id={`amount-${row.id}`}
                      inputMode="decimal"
                      disabled={!selected}
                      value={draft?.amountRupees ?? ""}
                      onChange={(event) =>
                        setAmount(row.id, event.target.value)
                      }
                      className={cn(
                        paperInput,
                        over && selected ? "border-red-400" : "",
                      )}
                    />
                    {selected && over ? (
                      <p className="text-[11px] text-red-600">
                        Exceeds open balance.
                      </p>
                    ) : null}
                    {selected && !over && amountPaise === row.outstanding ? (
                      <p className="text-[11px] text-emerald-700">
                        Closes this diversion fully.
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
          <span>
            {selectedRows.length} diversion
            {selectedRows.length === 1 ? "" : "s"} selected
          </span>
          <span className="font-semibold">
            Total return {formatInrFromPaise(totalPaise)}
          </span>
        </div>
      </section>

      <input type="hidden" name="allocationsJson" value={allocationsJson} />
      <input type="hidden" name="visibility" value="PROJECT_SHARED" />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="transactionDate" className={paperLabel}>
            Return date
          </Label>
          <Input
            id="transactionDate"
            name="transactionDate"
            type="date"
            required
            defaultValue={initialDate}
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
            {METHODS.map((method) => (
              <option key={method} value={method}>
                {method.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="paidTo" className={paperLabel}>
            Paid to / from
          </Label>
          <Input
            id="paidTo"
            name="paidTo"
            placeholder="Bank / person returning funds"
            className={paperInput}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="referenceNumber" className={paperLabel}>
            Reference / UTR
          </Label>
          <Input
            id="referenceNumber"
            name="referenceNumber"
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
            placeholder="Optional shared note for this multi-return"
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
            className={paperTextarea}
            placeholder="Optional audit notes"
          />
        </div>
        <div className="sm:col-span-2">
          <PaymentProofUpload
            slug={slug}
            paymentMethod={paymentMethod}
            cloudinaryReady={cloudinaryReady}
            maxFiles={MAX_LOAN_PAYMENT_PROOFS}
            surface="paper"
          />
        </div>
      </div>

      <Button
        type="submit"
        disabled={pending || selectedRows.length === 0 || totalPaise <= 0}
        className={cn(paperButton, "w-full sm:w-auto")}
      >
        {pending
          ? "Recording returns…"
          : `Record multi-return · ${formatInrFromPaise(totalPaise)}`}
      </Button>
    </form>
  );
}
