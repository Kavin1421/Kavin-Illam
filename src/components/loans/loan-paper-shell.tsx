import Link from "next/link";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * MediCore-style light panel on the dark app shell for loan forms.
 */
export function LoanPaperShell({
  title,
  description,
  backHref,
  backLabel = "Back",
  children,
}: {
  title: string;
  description?: string;
  backHref: string;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="font-heading text-2xl tracking-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          {description ? (
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        <Link
          href={backHref}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "border-border bg-muted text-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {backLabel}
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-white text-slate-900 shadow-none">
        <div className="p-5 sm:p-7">{children}</div>
      </div>
    </div>
  );
}
