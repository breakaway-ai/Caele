"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Celebrate } from "@/components/celebrate";

const KEY = "caele-celebrate";

type Mark = { at: number; from: string; label: string };

function readMark(): Mark | null {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Mark;
    if (!data.at || !data.from || !data.label) return null;
    return data;
  } catch {
    return null;
  }
}

export function MotionCues() {
  const pathname = usePathname();
  const [burst, setBurst] = useState<string | null>(null);

  useEffect(() => {
    const onSubmit = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      const submitter = (event as SubmitEvent).submitter;
      const label = submitter?.textContent?.toLowerCase() ?? "";
      let message: string | null = null;
      if (label.includes("guardar")) message = "Gasto guardado";
      else if (label.includes("efectivo")) message = "Pago registrado";
      if (!message) return;
      const mark: Mark = { at: Date.now(), from: location.pathname, label: message };
      sessionStorage.setItem(KEY, JSON.stringify(mark));
      const started = Date.now();
      const timer = window.setInterval(() => {
        const current = sessionStorage.getItem(KEY);
        if (current !== JSON.stringify(mark)) {
          window.clearInterval(timer);
          return;
        }
        const stayed = location.pathname === mark.from;
        const failed = stayed && document.querySelector("[role=alert]");
        if (failed || Date.now() - started > 15000) {
          sessionStorage.removeItem(KEY);
          window.clearInterval(timer);
        }
      }, 300);
    };
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, []);

  useEffect(() => {
    const mark = readMark();
    if (!mark) return;
    if (mark.from === pathname) return;
    sessionStorage.removeItem(KEY);
    if (Date.now() - mark.at > 15000) return;
    const label = mark.label;
    const timer = window.setTimeout(() => setBurst(label), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 700);
    return () => window.clearTimeout(timer);
  }, [burst]);

  if (!burst) return null;
  return <Celebrate label={burst} />;
}
