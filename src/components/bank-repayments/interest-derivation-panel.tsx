"use client";

import { useState } from "react";

import { ShareBankStatementControls } from "@/components/bank-repayments/share-bank-statement";
import { VarianceBadge } from "@/components/bank-repayments/variance-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  segmentInterestFormula,
  varianceStatusLabel,
  varianceTalkingPoint,
  type InstallmentExpectation,
  type VarianceStatus,
} from "@/server/bank-repayments/emi";

function formalDate(ymd: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y!, m! - 1, d!)));
}

function shortDate(ymd: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y!, m! - 1, d!)));
}

export function InterestDerivationPanel({
  slug,
  expectation,
  annualRateBps,
  periodYear,
  periodMonth,
  repaymentId,
  paidPaise = null,
  varianceStatus = null,
  variancePaise = null,
  surface = "paper",
}: {
  slug: string;
  expectation: InstallmentExpectation;
  annualRateBps: number | null | undefined;
  periodYear: number;
  periodMonth: number;
  repaymentId?: string | null;
  paidPaise?: number | null;
  varianceStatus?: VarianceStatus | null;
  variancePaise?: number | null;
  surface?: "paper" | "dark";
}) {
  const [includeDerivation, setIncludeDerivation] = useState(true);
  const [includeProofs, setIncludeProofs] = useState(Boolean(repaymentId));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rateBps = annualRateBps ?? 0;
  const rateLabel =
    annualRateBps != null ? `${(annualRateBps / 100).toFixed(2)}%` : "—";

  async function downloadPdf() {
    setPending(true);
    setError(null);
    try {
      const derivation = includeDerivation ? "1" : "0";
      const proofs = includeProofs ? "1" : "0";
      const url = repaymentId
        ? `/api/p/${slug}/bank-repayments/${repaymentId}/pdf?derivation=${derivation}&proofs=${proofs}`
        : `/api/p/${slug}/bank-repayments/period/pdf?year=${periodYear}&month=${periodMonth}&derivation=${derivation}&proofs=${proofs}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Could not generate PDF.");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download =
        match?.[1] ??
        `Bank-EMI-${periodYear}-${String(periodMonth).padStart(2, "0")}.pdf`;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Delay revoke so installed PWA / iOS can finish reading the blob.
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF download failed.");
    } finally {
      setPending(false);
    }
  }

  const isPaper = surface === "paper";
  const resolvedVariance: VarianceStatus | null =
    varianceStatus && varianceStatus !== "UNSET"
      ? varianceStatus
      : paidPaise != null
        ? paidPaise === expectation.expectedPaise
          ? "MATCH"
          : paidPaise < expectation.expectedPaise
            ? "SHORTFALL"
            : "EXCESS"
        : null;
  const resolvedVariancePaise =
    variancePaise ??
    (paidPaise != null ? paidPaise - expectation.expectedPaise : null);
  const talkingPoint =
    paidPaise != null && resolvedVariance && resolvedVariancePaise != null
      ? varianceTalkingPoint(
          resolvedVariance,
          paidPaise,
          expectation.expectedPaise,
          resolvedVariancePaise,
          "₹",
        )
      : `Auto-computed installment due ${formalDate(expectation.dueDate)} is ${formatInrFromPaise(expectation.expectedPaise)}. Not yet recorded as paid.`;

  return (
    <section
      className={cn(
        "overflow-hidden bg-white",
        isPaper
          ? "rounded-sm border border-[#e5e7eb] shadow-[0_20px_50px_rgba(10,15,26,0.07)]"
          : "rounded-sm border border-white/12 shadow-[0_20px_50px_rgba(2,44,34,0.18)]",
      )}
    >
      <div className="h-[3px] bg-[#0c3b36]" />

      <div className="border-b border-[#0a0f1a] px-6 py-6 sm:px-9">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0 max-w-xl">
            <p className="text-[10px] font-medium tracking-[0.28em] text-[#0c3b36] uppercase">
              Home loan · interest statement
            </p>
            <h3 className="mt-2.5 font-heading text-[1.65rem] leading-tight tracking-tight text-[#0a0f1a]">
              Due {formalDate(expectation.dueDate)}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
              {shortDate(expectation.periodStart)} –{" "}
              {shortDate(expectation.periodEnd)} · {rateLabel} p.a. ·
              actual/365
              {expectation.inMoratorium
                ? " · interest only under moratorium"
                : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] tracking-[0.2em] text-[#6b7280] uppercase">
              {paidPaise != null ? "Amount remitted" : "Amount due"}
            </p>
            <p className="mt-1.5 text-[2rem] font-semibold tracking-tight text-[#0c3b36]">
              {formatInrFromPaise(paidPaise ?? expectation.expectedPaise)}
            </p>
            {resolvedVariance ? (
              <div className="mt-2 flex justify-end">
                <VarianceBadge
                  status={resolvedVariance}
                  variancePaise={resolvedVariancePaise ?? 0}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="space-y-7 px-6 py-7 sm:px-9">
        {paidPaise != null && resolvedVariance ? (
          <div className="border-l-[3px] border-[#0c3b36] bg-[#f8fafc] px-4 py-3.5">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-[#0c3b36] uppercase">
              Payment vs auto-computed ·{" "}
              {varianceStatusLabel(resolvedVariance)}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#0a0f1a]">
              {talkingPoint}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-[10px] tracking-wide text-[#6b7280] uppercase">
                  Expected
                </p>
                <p className="font-semibold text-[#0a0f1a]">
                  {formatInrFromPaise(expectation.expectedPaise)}
                </p>
              </div>
              <div>
                <p className="text-[10px] tracking-wide text-[#6b7280] uppercase">
                  Paid
                </p>
                <p className="font-semibold text-[#0a0f1a]">
                  {formatInrFromPaise(paidPaise)}
                </p>
              </div>
              <div>
                <p className="text-[10px] tracking-wide text-[#6b7280] uppercase">
                  Difference
                </p>
                <p className="font-semibold text-[#0a0f1a]">
                  {resolvedVariancePaise != null &&
                  Number.isFinite(resolvedVariancePaise) &&
                  Math.round(resolvedVariancePaise) !== 0
                    ? `${resolvedVariancePaise > 0 ? "+" : "−"}${formatInrFromPaise(Math.abs(Math.round(resolvedVariancePaise)))}`
                    : formatInrFromPaise(0)}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="max-w-2xl text-sm leading-relaxed text-[#6b7280]">
            {talkingPoint} Daily interest on credited principal at the
            contracted annual rate, divided by 365. Principal steps on each
            disbursement date.
          </p>
        )}

        <div>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h4 className="text-sm font-semibold tracking-tight text-[#0a0f1a]">
              Interest derivation
            </h4>
            <p className="text-[11px] tracking-wide text-[#6b7280]">
              Principal × rate × days ÷ 365
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-y border-[#0a0f1a] text-[10px] tracking-[0.14em] text-[#0a0f1a] uppercase">
                  <th className="px-2 py-3 font-semibold">Period</th>
                  <th className="px-2 py-3 text-right font-semibold">
                    Principal
                  </th>
                  <th className="px-2 py-3 text-right font-semibold">Days</th>
                  <th className="px-2 py-3 text-right font-semibold">
                    Interest
                  </th>
                  <th className="px-2 py-3 font-semibold">Working</th>
                </tr>
              </thead>
              <tbody>
                {expectation.segments.map((seg) => (
                  <tr
                    key={`${seg.fromDate}-${seg.principalPaise}`}
                    className="border-b border-[#e5e7eb]"
                  >
                    <td className="px-2 py-3.5 text-[#0a0f1a]">
                      {shortDate(seg.fromDate)} – {shortDate(seg.toDate)}
                    </td>
                    <td className="px-2 py-3.5 text-right font-medium text-[#0a0f1a]">
                      {formatInrFromPaise(seg.principalPaise)}
                    </td>
                    <td className="px-2 py-3.5 text-right text-[#6b7280]">
                      {seg.days}
                    </td>
                    <td className="px-2 py-3.5 text-right font-semibold text-[#0a0f1a]">
                      {formatInrFromPaise(seg.interestPaise)}
                    </td>
                    <td className="px-2 py-3.5 font-mono text-[11px] text-[#6b7280]">
                      {segmentInterestFormula(
                        seg.principalPaise,
                        seg.annualRateBps ?? rateBps,
                        seg.days,
                        seg.interestPaise,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-end gap-5 border-b-2 border-[#0a0f1a] bg-[#f8fafc] px-2 py-3.5">
              <span className="text-[10px] tracking-[0.16em] text-[#6b7280] uppercase">
                Total interest
              </span>
              <span className="text-lg font-semibold tracking-tight text-[#0a0f1a]">
                {formatInrFromPaise(expectation.interestPaise)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4 border-t border-[#e5e7eb] pt-5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <label className="flex items-center gap-2.5 text-sm text-[#6b7280]">
              <input
                type="checkbox"
                checked={includeDerivation}
                onChange={(event) =>
                  setIncludeDerivation(event.target.checked)
                }
                className="h-4 w-4 rounded-sm border-[#c5ccd6]"
              />
              Attach interest derivation
            </label>
            <label className="flex items-center gap-2.5 text-sm text-[#6b7280]">
              <input
                type="checkbox"
                checked={includeProofs}
                onChange={(event) => setIncludeProofs(event.target.checked)}
                className="h-4 w-4 rounded-sm border-[#c5ccd6]"
              />
              Attach payment proofs
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <ShareBankStatementControls
              slug={slug}
              periodYear={periodYear}
              periodMonth={periodMonth}
              repaymentId={repaymentId}
              talkingPoint={talkingPoint}
              expectedLabel={formatInrFromPaise(expectation.expectedPaise)}
              paidLabel={
                paidPaise != null
                  ? formatInrFromPaise(paidPaise)
                  : "Not paid"
              }
              includeDerivation={includeDerivation}
              includeProofs={includeProofs}
            />
            <button
              type="button"
              disabled={pending}
              onClick={() => void downloadPdf()}
              className={cn(
                buttonVariants(),
                "h-11 rounded-sm bg-[#0a0f1a] px-5 text-white hover:bg-[#1a2333]",
              )}
            >
              {pending
                ? "Preparing…"
                : repaymentId
                  ? "Download payment statement"
                  : "Download interest statement"}
            </button>
          </div>
        </div>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </section>
  );
}
