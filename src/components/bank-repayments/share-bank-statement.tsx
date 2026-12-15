"use client";

import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CANARA_HOME_LOAN } from "@/server/loans/canara-home-loan";

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && err.name === "AbortError")
  );
}

function openExternalUrl(url: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

async function copyText(text: string): Promise<void> {
  if (typeof navigator.clipboard?.writeText === "function") {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  textarea.remove();
  if (!ok) throw new Error("Copy failed.");
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Delay revoke so iOS / installed PWA can finish reading the blob.
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export function ShareBankStatementControls({
  slug,
  periodYear,
  periodMonth,
  repaymentId,
  talkingPoint,
  expectedLabel,
  paidLabel,
  includeDerivation,
  includeProofs,
}: {
  slug: string;
  periodYear: number;
  periodMonth: number;
  repaymentId?: string | null;
  talkingPoint: string;
  expectedLabel: string;
  paidLabel: string;
  includeDerivation: boolean;
  includeProofs: boolean;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const message = [
    talkingPoint,
    `Expected: ${expectedLabel}`,
    `Paid: ${paidLabel}`,
    `Loan A/c ${CANARA_HOME_LOAN.accountNumber} · IFSC ${CANARA_HOME_LOAN.ifsc}`,
    `Holder ${CANARA_HOME_LOAN.accountHolderName}`,
  ].join("\n");

  function pdfUrl() {
    const derivation = includeDerivation ? "1" : "0";
    const proofs = includeProofs ? "1" : "0";
    if (repaymentId) {
      return `/api/p/${slug}/bank-repayments/${repaymentId}/pdf?derivation=${derivation}&proofs=${proofs}`;
    }
    return `/api/p/${slug}/bank-repayments/period/pdf?year=${periodYear}&month=${periodMonth}&derivation=${derivation}&proofs=${proofs}`;
  }

  async function copyMessage() {
    try {
      await copyText(message);
      setStatus("Copied talking point.");
    } catch {
      setStatus("Could not copy.");
    }
  }

  function openWhatsApp() {
    openExternalUrl(`https://wa.me/?text=${encodeURIComponent(message)}`);
  }

  async function sharePdf() {
    setPending(true);
    setStatus(null);
    try {
      const res = await fetch(pdfUrl(), { cache: "no-store" });
      if (!res.ok) throw new Error("PDF failed.");
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const fileName =
        match?.[1] ??
        `Bank-EMI-${periodYear}-${String(periodMonth).padStart(2, "0")}.pdf`;
      const file = new File([blob], fileName, { type: "application/pdf" });

      const canShareFiles =
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (canShareFiles && typeof navigator.share === "function") {
        try {
          await navigator.share({
            files: [file],
            title: fileName,
            text: message,
          });
          setStatus("Shared.");
          return;
        } catch (err) {
          if (isAbortError(err)) {
            setStatus(null);
            return;
          }
          // Fall through to download when share is unavailable / rejected.
        }
      }

      triggerBlobDownload(blob, fileName);
      setStatus("PDF saved — attach it in WhatsApp.");
    } catch {
      setStatus("Could not share PDF.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void copyMessage()}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-10 rounded-sm border-[#c5ccd6] bg-white px-3 text-[#0a0f1a]",
        )}
      >
        Copy note
      </button>
      <button
        type="button"
        onClick={openWhatsApp}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-10 rounded-sm border-[#c5ccd6] bg-white px-3 text-[#0a0f1a]",
        )}
      >
        WhatsApp
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => void sharePdf()}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-10 rounded-sm border-[#c5ccd6] bg-white px-3 text-[#0a0f1a]",
        )}
      >
        {pending ? "Preparing…" : "Share PDF"}
      </button>
      {status ? (
        <p className="w-full text-xs text-[#6b7280]">{status}</p>
      ) : null}
    </div>
  );
}
