import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { dataMode, requireSupabaseAuth } from "@/lib/env";
import { db } from "@/lib/service/common";
import type { Person, Profile } from "@/lib/data/types";
import { readSessionToken, SESSION_COOKIE } from "./session";

export const supabaseServer = cache(async () => {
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
});

async function sessionUserId(): Promise<string | null> {
  if (dataMode() === "mock") {
    const cookieStore = await cookies();
    return readSessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;
  const sub = data.claims.sub;
  return typeof sub === "string" && sub.length > 0 ? sub : null;
}

/**
 * One auth check and one parallel profile/person read per request.
 * Outside a request (tests, scripts) this returns null and callers hit the repo directly.
 */
export const loadSession = cache(async (): Promise<{ profile: Profile; person: Person | null } | null> => {
  let id: string | null;
  try {
    await connection();
    id = await sessionUserId();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("outside a request scope")) return null;
    throw error;
  }
  if (!id) return null;
  const [profile, person] = await Promise.all([db().profile(id), db().personByProfile(id)]);
  if (!profile) return null;
  return { profile, person };
});

/** Person row already loaded for this profile in the current request. `undefined` means "no session". */
export async function sessionPerson(profileId: string): Promise<Person | null | undefined> {
  const session = await loadSession();
  if (!session || session.profile.id !== profileId) return undefined;
  return session.person;
}

export async function currentProfile(): Promise<Profile | null> {
  const session = await loadSession();
  return session?.profile ?? null;
}

export async function requireProfile(): Promise<Profile> {
  const profile = await currentProfile();
  if (!profile) redirect("/entrar");
  return profile;
}
