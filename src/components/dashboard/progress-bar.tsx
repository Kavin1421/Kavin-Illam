"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
}

export function ProgressBar({
  value,
  className,
  trackClassName,
  fillClassName,
}: {
  /** 0–100 */
  value: number;
  className?: string;
  trackClassName?: string;
  fillClassName?: string;
}) {
  const safe = Math.max(0, Math.min(100, value));
  const reduced = usePrefersReducedMotion();
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = window.requestAnimationFrame(() => setWidth(safe));
    return () => window.cancelAnimationFrame(id);
  }, [safe, reduced]);

  const shown = reduced ? safe : width;

  return (
    <div
      className={cn(
        "h-2.5 w-full overflow-hidden rounded-full bg-muted",
        trackClassName,
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(safe)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          "h-full rounded-full bg-primary",
          !reduced &&
            "transition-[width] duration-[800ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
          fillClassName,
        )}
        style={{ width: `${shown}%` }}
      />
    </div>
  );
}
