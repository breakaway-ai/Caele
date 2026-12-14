import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { Emoji3D } from "@/components/emoji-3d";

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
    </AuthShell>
  );
}
