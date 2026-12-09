import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/auth/current";

/** Session and Supabase are request-only. Preview builds do not have the service role key. */
export const dynamic = "force-dynamic";

function NameFallback({ width }: { width: string }) {
  return <span className={`inline-block h-4 ${width} animate-pulse rounded bg-muted`} />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      greeting={
        <Suspense fallback={<NameFallback width="w-24" />}>
          <Greeting />
        </Suspense>
      }
      asideName={
        <Suspense fallback={<NameFallback width="w-28" />}>
          <AsideName />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}

async function Greeting() {
  const profile = await requireProfile();
  return <>Hola, {profile.displayName.split(" ")[0]}</>;
}

async function AsideName() {
  const profile = await requireProfile();
  return <>{profile.displayName}</>;
}
