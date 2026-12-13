import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { Emoji3D } from "@/components/emoji-3d";

export default async function RegistroPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const query = await searchParams;
  return (
    <AuthShell>
      <div className="mb-6 flex items-end gap-1 md:hidden" aria-hidden>
        <Emoji3D name="handshake" size={72} priority />
        <Emoji3D name="taco" size={48} delay="0.4s" className="mb-1" />
      </div>
      <h1 className="display text-5xl text-balance sm:text-6xl">Crea tu cuenta</h1>
      <p className="mt-3 mb-8 text-muted-foreground">
        El celular es para que CoDi te avise en tu app de banco. Puedes agregarlo después, en tu cuenta.
      </p>
      <AuthForm mode="signup" invite={query.invite} />
    </AuthShell>
  );
}
