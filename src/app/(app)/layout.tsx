import { Shell } from "@/components/shell";
import { requireProfile } from "@/lib/auth/current";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  return <Shell profile={profile}>{children}</Shell>;
}
