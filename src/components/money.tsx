import { cn } from "cn";
import { formatMXN } from "@/lib/domain/money";

export function Money({ cents, className }: { cents: number; className?: string }) {
  return <span className={cn("tabular-nums tracking-tight", className)}>{formatMXN(cents)}</span>;
}

export function BalanceFigure({ cents, label, size = "lg" }: { cents: number; label?: string; size?: "lg" | "sm" }) {
  const text = label ?? (cents > 0 ? "Te deben" : cents < 0 ? "Debes" : "A mano");
  const tone = cents > 0 ? "text-primary" : cents < 0 ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground";
  return (
    <div className={size === "sm" ? "text-right" : undefined}>
      <p className="text-xs text-muted-foreground">{text}</p>
      <p className={cn(size === "lg" ? "text-3xl" : "text-base", "font-semibold", tone)}>
        <Money cents={Math.abs(cents)} />
      </p>
    </div>
  );
}
