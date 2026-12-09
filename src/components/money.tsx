"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "cn";
import { formatMXN } from "@/lib/domain/money";

export function Money({ cents, className }: { cents: number; className?: string }) {
  return <span className={cn("tabular-nums tracking-tight", className)}>{formatMXN(cents)}</span>;
}

function CountUp({ cents, align }: { cents: number; align: "start" | "end" }) {
  const target = Math.abs(cents);
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.textContent = formatMXN(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 350);
      const eased = 1 - (1 - t) ** 3;
      node.textContent = formatMXN(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    node.textContent = formatMXN(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return (
    <span className={cn("inline-grid", align === "end" ? "justify-items-end" : "justify-items-start")}>
      <span className="invisible col-start-1 row-start-1">{formatMXN(target)}</span>
      <span ref={ref} className="col-start-1 row-start-1">
        {formatMXN(target)}
      </span>
    </span>
  );
}

export function BalanceFigure({ cents, label, size = "lg" }: { cents: number; label?: string; size?: "lg" | "sm" }) {
  const text = label ?? (cents > 0 ? "Te deben" : cents < 0 ? "Debes" : "A mano");
  const tone = cents > 0 ? "text-primary" : cents < 0 ? "text-owe" : "text-muted-foreground";
  return (
    <div className={size === "sm" ? "text-right" : undefined}>
      <p className="text-xs text-muted-foreground">{text}</p>
      <p className={cn(size === "lg" ? "text-3xl" : "text-base", "font-semibold", tone)}>
        <CountUp cents={cents} align={size === "sm" ? "end" : "start"} />
      </p>
    </div>
  );
}
