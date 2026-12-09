import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current";
import { formatPhone } from "@/lib/domain/phone";
import { PageSkeleton } from "@/components/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { ProfileForms, RefreshClabe } from "./forms";

const statusCopy: Record<string, { label: string; detail: string }> = {
  none: { label: "Sin CLABE", detail: "Regístrala para poder recibir un cobro CoDi." },
  pending: { label: "Pendiente", detail: "Banxico todavía no la activa. Puede tardar hasta 5 días hábiles." },
  processing: { label: "En proceso", detail: "pey ya la envió. Banxico puede tardar hasta 5 días hábiles." },
  active: { label: "Activa", detail: "Los cobros CoDi entran a esta cuenta." },
  error: { label: "Error", detail: "Revisa el dato con tu banco y vuelve a registrarla." },
};

export default function CuentaPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tu cuenta</h1>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AccountBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AccountBody({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const profile = await requireProfile();
  const query = await searchParams;
  const status = statusCopy[profile.codiStatus] ?? statusCopy.none;
  return (
    <>
      <p className="text-sm text-muted-foreground">{profile.email}</p>
      {query.ok ? <p className="rounded-xl bg-accent px-3 py-2 text-sm text-accent-foreground">Listo, guardamos el cambio.</p> : null}
      <section className="rounded-2xl border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Estado CoDi</p>
            <p className="font-medium">{status.label}</p>
          </div>
          <Badge variant={profile.codiStatus === "active" ? "default" : profile.codiStatus === "error" ? "destructive" : "secondary"}>
            {profile.codiStatus.toUpperCase()}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{profile.codiError ?? status.detail}</p>
        {profile.clabeLast4 ? <p className="mt-2 text-sm">CLABE terminación {profile.clabeLast4}</p> : null}
        {profile.accountHolderName ? <p className="text-sm">{profile.accountHolderName}</p> : null}
        {profile.peyBankAccountId ? (
          <div className="mt-3">
            <RefreshClabe />
          </div>
        ) : null}
      </section>
      <ProfileForms name={profile.displayName} phone={profile.phone10 ? formatPhone(profile.phone10) : ""} holder={profile.accountHolderName ?? profile.displayName} />
    </>
  );
}
