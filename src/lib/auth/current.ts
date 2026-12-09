import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { dataMode, requireSupabaseAuth } from "@/lib/env";
import { db } from "@/lib/service/common";
import type { Profile } from "@/lib/data/types";
import { readSessionToken, SESSION_COOKIE } from "./session";

export async function supabaseServer() {
  await connection();
  const { url, anonKey } = requireSupabaseAuth();
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (all) => {
        for (const { name, value, options } of all) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}

export async function currentProfile(): Promise<Profile | null> {
  await connection();
  if (dataMode() === "mock") {
    const cookieStore = await cookies();
    const id = await readSessionToken(cookieStore.get(SESSION_COOKIE)?.value);
    if (!id) return null;
    return db().profile(id);
  }
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return db().profile(data.user.id);
}

export async function requireProfile(): Promise<Profile> {
  const profile = await currentProfile();
  if (!profile) redirect("/entrar");
  return profile;
}
