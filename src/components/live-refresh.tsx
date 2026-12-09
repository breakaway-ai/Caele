"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

/** Polls, and listens to Supabase Realtime on `payments` when the project is connected. */
export function LiveRefresh({ active, paymentId }: { active: boolean; paymentId?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), 4000);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return () => clearInterval(timer);
    const supabase = createBrowserClient(url, key);
    const channel = supabase
      .channel(paymentId ? `pago-${paymentId}` : "caele-pagos")
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => router.refresh())
      .subscribe();
    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [active, paymentId, router]);
  return null;
}
