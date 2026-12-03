"use client";

import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FyCertificateDownload({
  slug,
  defaultFyStartYear,
}: {
  slug: string;
  defaultFyStartYear: number;
}) {
  const [fyStartYear, setFyStartYear] = useState(defaultFyStartYear);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/p/${slug}/bank-repayments/certificate/pdf?fyStartYear=${fyStartYear}`,
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Could not generate certificate.");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(blob);
      anchor.download =
        match?.[1] ?? `Interest-Certificate-FY-${fyStartYear}.pdf`;
      anchor.click();
      URL.revokeObjectURL(anchor.href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setPending(false);
    }
  }

  const endYy = String(fyStartYear + 1).slice(-2);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="space-y-1 text-sm text-teal-100/80">
        <span className="block text-[10px] tracking-[0.16em] uppercase">
          Interest certificate (FY)
        </span>
        <select
          value={fyStartYear}
          onChange={(event) =>
            setFyStartYear(Number.parseInt(event.target.value, 10))
          }
          className="h-10 rounded-sm border border-white/20 bg-white/10 px-3 text-sm text-white outline-none"
        >
          {[defaultFyStartYear - 1, defaultFyStartYear, defaultFyStartYear + 1].map(
            (year) => (
              <option key={year} value={year} className="text-slate-900">
                FY {year}–{String(year + 1).slice(-2)}
              </option>
            ),
          )}
        </select>
      </label>
      <button
        type="button"
        disabled={pending}
        onClick={() => void download()}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-10 border-white/25 bg-white/10 text-white hover:bg-white/15",
        )}
      >
        {pending ? "Preparing…" : `Download FY ${fyStartYear}–${endYy}`}
      </button>
      {error ? <p className="w-full text-sm text-amber-200">{error}</p> : null}
    </div>
  );
}
