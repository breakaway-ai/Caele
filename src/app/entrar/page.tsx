import Link from "next/link";
import { dataMode } from "@/lib/env";
import { formatPhone } from "@/lib/domain/phone";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/data/seed";
import { demoLoginAction, loginAction, signupAction } from "@/server/actions";
import { ErrorNote } from "@/components/ui";
import { Submit } from "@/components/submit";

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ error?: string; modo?: string }> }) {
  const params = await searchParams;
  const mock = dataMode() === "mock";
  const signup = params.modo === "crear";

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-lg content-start gap-5 px-4 py-6">
      <Link href="/" className="display text-3xl text-noche no-underline">
        Cáele
      </Link>
      <div>
        <h1 className="display text-4xl">{signup ? "Crea tu cuenta" : "Qué bueno que llegaste"}</h1>
        <p className="mt-2 text-tinta-suave">Tu celular de 10 dígitos es tu nombre en el grupo. Así te escribimos por WhatsApp y te llega el CoDi.</p>
      </div>
      <ErrorNote error={params.error} />

      <form action={signup ? signupAction : loginAction} className="grid gap-3">
        {signup ? (
          <label className="label">
            Nombre
            <input className="field" name="name" required autoComplete="name" placeholder="Vale Mendoza" />
          </label>
        ) : null}
        <label className="label">
          Celular
          <input className="field" name="phone" required inputMode="tel" autoComplete="tel" placeholder="55 0000 0001" />
        </label>
        <label className="label">
          Contraseña
          <input className="field" name="password" type="password" required minLength={8} autoComplete={signup ? "new-password" : "current-password"} />
        </label>
        <Submit className="btn btn-primary btn-block">{signup ? "Crear cuenta" : "Entrar"}</Submit>
      </form>

      <p className="text-sm">
        {signup ? (
          <Link className="font-bold" href="/entrar">
            Ya tengo cuenta
          </Link>
        ) : (
          <Link className="font-bold" href="/entrar?modo=crear">
            Crear cuenta
          </Link>
        )}
      </p>

      {mock ? (
        <section className="card grid gap-3 p-4">
          <div>
            <h2 className="font-extrabold">Demo sin contraseña</h2>
            <p className="text-sm text-tinta-suave">
              Solo en modo mock. Contraseña de las tres: <span className="font-bold">{DEMO_PASSWORD}</span>. Sofi no tiene cuenta: aprueba por el chat.
            </p>
          </div>
          {DEMO_USERS.map((user) => (
            <form key={user.id} action={demoLoginAction}>
              <input type="hidden" name="id" value={user.id} />
              <Submit className="btn btn-noche btn-block">
                Entrar como {user.name} · {formatPhone(user.phone10)}
              </Submit>
            </form>
          ))}
        </section>
      ) : (
        <p className="notice">En Supabase el correo interno es tu celular @users.caele.app. Desactiva “Confirm email” para entrar al momento.</p>
      )}
    </div>
  );
}
