import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { Emoji3D } from "@/components/emoji-3d";
import { demoLoginAction } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/data/seed";

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; invite?: string; next?: string }>;
}) {
  const query = await searchParams;
  return (
    <AuthShell>
      <div className="mb-6 flex items-end gap-1 md:hidden" aria-hidden>
        <Emoji3D name="phone" size={72} priority />
        <Emoji3D name="coin" size={48} delay="0.45s" className="mb-1" priority />
      </div>
      <h1 className="display text-5xl sm:text-6xl">Entra</h1>
      <p className="mt-3 mb-8 text-muted-foreground">Con el correo y la contraseña de tu cuenta.</p>
      {query.error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {query.error}
        </p>
      ) : null}
      <AuthForm mode="login" invite={query.invite} next={query.next} />
      <details className="mt-8 rounded-3xl border bg-card p-4 sm:p-5">
        <summary className="cursor-pointer text-sm font-medium">Cuentas de prueba para explorar</summary>
        <p className="mt-3 mb-3 text-sm text-muted-foreground">
          Contraseña <span className="font-medium text-foreground">{DEMO_PASSWORD}</span>.
        </p>
        <div className="grid gap-2">
          {DEMO_USERS.map((user) => (
            <form key={user.id} action={demoLoginAction}>
              <input type="hidden" name="email" value={user.email} />
              <input type="hidden" name="password" value={DEMO_PASSWORD} />
              {query.invite ? <input type="hidden" name="invite" value={query.invite} /> : null}
              <Button type="submit" variant="outline" className="h-11 w-full">
                Entrar con la cuenta de {user.name.split(" ")[0]}
              </Button>
            </form>
          ))}
        </div>
      </details>
    </AuthShell>
  );
}
