import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current";
import { peyMode } from "@/lib/env";
import { refreshClabeOnView } from "@/lib/service/account";
import { formatPhone } from "@/lib/domain/phone";
import { PageSkeleton } from "@/components/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { AccountForm, LogoutButton, RefreshClabe } from "./forms";

const statusCopy: Record<string, { label: string; detail: string }> = {
  none: { label: "Sin registrar", detail: "Registra tu CLABE para poder recibir un cobro CoDi." },
  pending: { label: "En validación", detail: "Tu CLABE está en validación con Banxico (hasta 5 días hábiles). Mientras tanto, tus cobros llegan a la cuenta de respaldo de Cáele." },
  processing: { label: "En validación", detail: "Tu CLABE está en validación con Banxico (hasta 5 días hábiles). Mientras tanto, tus cobros llegan a la cuenta de respaldo de Cáele." },
  active: { label: "Activa", detail: "Los cobros CoDi entran a esta cuenta." },
  error: { label: "Error", detail: "Revisa el dato con tu banco y vuelve a registrarla." },
};

export default function CuentaPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Tu cuenta</h1>
        <LogoutButton />
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AccountBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AccountBody({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const profile = await refreshClabeOnView(await requireProfile());
  const query = await searchParams;
  const mock = peyMode() === "mock";
  const mockId = profile.peyBankAccountId?.startsWith("mock_") ?? false;
  const staleClabe = !mock && mockId;
  const clabeState: "active" | "validating" | "simulated" | "none" =
    profile.codiStatus === "active" && profile.peyBankAccountId && !mockId
      ? "active"
      : mock && profile.codiStatus === "active"
        ? "simulated"
        : profile.peyBankAccountId && !mockId && profile.codiStatus !== "none" && profile.codiStatus !== "error"
          ? "validating"
          : "none";
  const status = staleClabe
    ? { label: "Por registrar", detail: "Vuelve a registrar tu CLABE para recibir en tu banco." }
    : mock && profile.codiStatus === "active"
      ? { label: "Simulada", detail: "En la demo la CLABE queda lista al momento. En un cobro real, Banxico puede tardar hasta 5 días hábiles." }
      : (statusCopy[profile.codiStatus] ?? statusCopy.none);
  return (
    <>
      <p className="text-sm text-muted-foreground">{profile.email}</p>
      {query.ok ? (
        <p className="rounded-xl bg-primary/15 px-3 py-2 text-sm font-medium text-primary" role="status">
          Listo, guardamos el cambio.
        </p>
      ) : null}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="rounded-2xl border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Estado CoDi</p>
              <p className="font-medium">{status?.label}</p>
            </div>
            <Badge variant={profile.codiStatus === "active" ? "default" : profile.codiStatus === "error" ? "destructive" : "secondary"}>
              {status?.label}
            </Badge>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{profile.codiError ?? status?.detail}</p>
          {profile.clabeLast4 ? <p className="mt-2 text-sm">CLABE terminación {profile.clabeLast4}</p> : null}
          {profile.accountHolderName ? <p className="text-sm">{profile.accountHolderName}</p> : null}
          {profile.peyBankAccountId ? (
            <div className="mt-3">
              <RefreshClabe />
            </div>
          ) : null}
        </section>
        <AccountForm
          name={profile.displayName}
          phone={profile.phone10 ? formatPhone(profile.phone10) : ""}
          holder={profile.accountHolderName ?? profile.displayName}
          clabeLast4={profile.clabeLast4}
          clabeState={clabeState}
        />
      </div>
    </>
  );
}
