import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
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
    <main id="contenido" className="mesh page-enter mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-8 text-lg font-semibold tracking-tight">
        Cáele
      </Link>
      <div className="mb-4 flex items-end gap-2" aria-hidden>
        <Emoji3D name="phone" size={88} priority />
        <Emoji3D name="coin" size={60} delay="0.45s" className="mb-1" priority />
      </div>
      <h1 className="display text-4xl">Entra</h1>
      <p className="mt-2 mb-6 text-muted-foreground">Con el correo y la contraseña de tu cuenta.</p>
      {query.error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {query.error}
        </p>
      ) : null}
      <AuthForm mode="login" invite={query.invite} next={query.next} />
      <div className="mt-8 rounded-2xl border bg-card p-4">
        <p className="text-sm font-medium">Cuentas de la demo</p>
        <p className="mt-1 mb-3 text-sm text-muted-foreground">Contraseña {DEMO_PASSWORD}. Sirven en local sin configurar nada.</p>
        <div className="flex flex-col gap-2">
          {DEMO_USERS.map((user) => (
            <form key={user.id} action={demoLoginAction}>
              <input type="hidden" name="email" value={user.email} />
              <input type="hidden" name="password" value={DEMO_PASSWORD} />
              {query.invite ? <input type="hidden" name="invite" value={query.invite} /> : null}
              <Button type="submit" variant="outline" className="h-11 w-full">
                Entrar como {user.name.split(" ")[0]}
              </Button>
            </form>
          ))}
        </div>
      </div>
    </main>
  );
}
