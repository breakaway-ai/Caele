import { requireProfile } from "@/lib/auth/current";
import { dataMode, demoChargeCents, peyMode } from "@/lib/env";
import { formatPhone } from "@/lib/domain/phone";
import { clabeAction, logoutAction, refreshClabeAction, resetDemoAction } from "@/server/actions";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { ErrorNote } from "@/components/ui";
import { Submit } from "@/components/submit";

const STATUS: Record<string, string> = {
  none: "Sin CLABE",
  pending: "Banxico la está dando de alta",
  processing: "En proceso con Banxico",
  active: "Lista para recibir CoDi",
  error: "Banxico rechazó el alta",
};

export default async function CuentaPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const profile = await requireProfile();
  const params = await searchParams;
  const demo = demoChargeCents();
  return (
    <div className="grid gap-4">
      <h1 className="display text-4xl">Tu cuenta</h1>
      <ErrorNote error={params.error} />
      <section className="card p-4">
        <p className="text-sm text-tinta-suave">Celular</p>
        <p className="figure text-2xl">{formatPhone(profile.phone10)}</p>
        <p className="mt-1 font-bold">{profile.displayName}</p>
      </section>

      <section className="grid gap-3">
        <h2 className="font-extrabold">CLABE para recibir CoDi</h2>
        <p className="text-sm text-tinta-suave">
          La registramos en pey y, cuando Banxico la marca activa, los cobros caen aquí. No guardamos los 18 dígitos: solo los últimos cuatro y el id de pey.
        </p>
        <p className="notice">
          {STATUS[profile.codiStatus] ?? profile.codiStatus}
          {profile.clabeLast4 ? ` · ****${profile.clabeLast4}` : ""}
          {profile.codiError ? ` · ${profile.codiError}` : ""}
        </p>
        <form action={clabeAction} className="grid gap-2">
          <label className="label">
            Titular, como en el banco
            <input className="field" name="holder" required defaultValue={profile.accountHolderName ?? profile.displayName} />
          </label>
          <label className="label">
            CLABE
            <input className="field" name="clabe" required inputMode="numeric" minLength={18} maxLength={22} placeholder="18 dígitos" autoComplete="off" />
          </label>
          <Submit className="btn btn-primary">Registrar CLABE</Submit>
        </form>
        {profile.peyBankAccountId ? (
          <form action={refreshClabeAction}>
            <Submit className="btn btn-ghost">Actualizar estado</Submit>
          </form>
        ) : null}
      </section>

      <section className="card grid gap-1 p-4 text-sm">
        <p>
          Datos: <span className="font-bold">{dataMode()}</span>
        </p>
        <p>
          pey: <span className="font-bold">{peyMode()}</span>
        </p>
        <p>Cobro demo: {demo === null ? "el monto real" : `${demo} centavo${demo === 1 ? "" : "s"}`}</p>
      </section>

      <form action={logoutAction}>
        <Submit className="btn btn-ghost">Salir</Submit>
      </form>
      {dataMode() === "mock" ? (
        <ConfirmSubmit action={resetDemoAction} message="¿Reiniciar la demo? Se borran los gastos y las resoluciones de prueba." className="btn btn-danger">
          Reiniciar datos de demo
        </ConfirmSubmit>
      ) : null}
    </div>
  );
}
