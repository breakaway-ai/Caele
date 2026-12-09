import { connection } from "next/server";
import { requireProfile } from "@/lib/auth/current";
import { AppShell } from "@/components/app-shell";

/** Session and Supabase are request-only. Preview builds do not have the service role key. */
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const profile = await requireProfile();
  return <AppShell name={profile.displayName}>{children}</AppShell>;
}
