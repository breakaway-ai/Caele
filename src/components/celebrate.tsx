"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { burstConfetti } from "@/components/confetti-burst";

export function Celebrate({ label }: { label: string }) {
  useEffect(() => {
    void burstConfetti();
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0 z-40" role="status">
      <span className="sr-only">{label}</span>
      <span className="celebrate-fallback absolute top-24 left-1/2 -translate-x-1/2 flex-col items-center gap-2">
        <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
          <Check className="size-7" strokeWidth={2.75} />
        </span>
        <span className="rounded-full bg-card px-3 py-1 text-sm font-semibold text-foreground shadow-sm">{label}</span>
      </span>
    </div>
  );
}

export function PaidCelebration({ id, active }: { id: string; active: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const key = `caele-paid-${id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    const showTimer = window.setTimeout(() => setShow(true), 0);
    const hideTimer = window.setTimeout(() => setShow(false), 2300);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [active, id]);
  if (!show) return null;
  return <Celebrate label="¡Saldado!" />;
}
