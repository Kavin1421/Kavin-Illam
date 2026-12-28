import { AnimatedMoney } from "@/components/dashboard/animated-money";

export function MetricCard({
  label,
  paise,
  hint,
}: {
  label: string;
  paise: number;
  hint?: string;
}) {
  return (
    <div className="surface-card @container relative min-w-0 p-4 sm:p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="metric-amount mt-2 leading-tight font-semibold tracking-tight text-foreground">
        <AnimatedMoney paise={paise} />
      </p>
      {hint ? (
        <p className="mt-2 text-xs leading-snug text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
