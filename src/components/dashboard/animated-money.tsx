import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Display integer paise as formatted INR. */
export function AnimatedMoney({
  paise,
  className,
}: {
  paise: number;
  className?: string;
}) {
  return (
    <span className={cn("font-tabular", className)}>
      {Number.isInteger(paise) ? formatInrFromPaise(paise) : "—"}
    </span>
  );
}

export function AnimatedPercent({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));

  return <span className={cn("font-tabular", className)}>{safe}%</span>;
}
