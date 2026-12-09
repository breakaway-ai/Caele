"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { Celebrate } from "@/components/celebrate";

export function MotionCues() {
  const pathname = usePathname();
  const [burst, setBurst] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const aviso = params.get("aviso");
    const festejo = params.get("festejo");
    if (!aviso && !festejo) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("aviso");
    url.searchParams.delete("festejo");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    const timer = window.setTimeout(() => {
      if (festejo) setBurst("¡Saldado!");
      if (aviso) setToast(aviso);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!burst && !toast) return;
    const timer = window.setTimeout(() => {
      setBurst(null);
      setToast(null);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [burst, toast]);

  if (!burst && !toast) return null;
  return (
    <>
      {burst ? <Celebrate label={burst} /> : null}
      {toast ? (
        <p
          role="status"
          className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg"
        >
          <Check className="size-4" strokeWidth={2.75} />
          {toast}
        </p>
      ) : null}
    </>
  );
}
