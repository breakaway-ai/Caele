"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

/** Keeps a settlement screen current: poll, and Supabase Realtime when the project is connected. */
export function LiveRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), 4000);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return () => clearInterval(timer);
    const supabase = createBrowserClient(url, key);
    const channel = supabase
      .channel("caele-resolucion")
      .on("postgres_changes", { event: "*", schema: "public", table: "transfers" }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "settlements" }, () => router.refresh())
      .subscribe();
    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [active, router]);
  return null;
}
