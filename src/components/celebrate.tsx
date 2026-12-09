"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Emoji3D } from "@/components/emoji-3d";

const bits = [
  { x: "-72px", y: "36px", rot: "-24deg", delay: "0ms", color: "var(--mango)", radius: "2px" },
  { x: "68px", y: "28px", rot: "18deg", delay: "30ms", color: "var(--primary)", radius: "999px" },
  { x: "-36px", y: "78px", rot: "12deg", delay: "50ms", color: "var(--mint)", radius: "999px" },
  { x: "40px", y: "74px", rot: "-16deg", delay: "20ms", color: "var(--owe)", radius: "2px" },
  { x: "-96px", y: "8px", rot: "28deg", delay: "70ms", color: "var(--primary)", radius: "2px" },
  { x: "98px", y: "4px", rot: "-20deg", delay: "40ms", color: "var(--mango)", radius: "999px" },
  { x: "-8px", y: "92px", rot: "8deg", delay: "80ms", color: "var(--mango)", radius: "999px" },
  { x: "12px", y: "-28px", rot: "-12deg", delay: "10ms", color: "var(--mint)", radius: "2px" },
  { x: "-54px", y: "-18px", rot: "22deg", delay: "60ms", color: "var(--owe)", radius: "999px" },
  { x: "56px", y: "-16px", rot: "-8deg", delay: "90ms", color: "var(--primary)", radius: "2px" },
  { x: "-110px", y: "52px", rot: "14deg", delay: "35ms", color: "var(--mint)", radius: "2px" },
  { x: "112px", y: "48px", rot: "-26deg", delay: "55ms", color: "var(--mango)", radius: "999px" },
];

export function Celebrate({ label, art = true }: { label: string; art?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center md:bottom-8 md:left-[15.5rem]" role="status">
      <div className="relative flex items-center gap-2 rounded-full border bg-card py-1.5 pr-4 pl-1.5 shadow-lg">
        {art ? <Emoji3D name="popper" size={40} alt="" float={false} /> : null}
        <span className="celebrate-badge relative grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-5" strokeWidth={2.75} />
        </span>
        <span className="text-sm font-semibold">{label}</span>
        <span className="celebrate-bits absolute top-1/2 left-1/2" aria-hidden>
          {bits.map((bit) => (
            <span
              key={`${bit.x}-${bit.y}`}
              className="celebrate-bit"
              style={{
                background: bit.color,
                borderRadius: bit.radius,
                animationDelay: bit.delay,
                ["--x" as string]: bit.x,
                ["--y" as string]: bit.y,
                ["--rot" as string]: bit.rot,
              }}
            />
          ))}
        </span>
      </div>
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
    const hideTimer = window.setTimeout(() => setShow(false), 700);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [active, id]);
  if (!show) return null;
  return <Celebrate label="Pago registrado" art={false} />;
}
