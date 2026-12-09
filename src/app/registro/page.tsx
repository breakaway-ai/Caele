import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { Emoji3D } from "@/components/emoji-3d";

export default async function RegistroPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const query = await searchParams;
  return (
    <main id="contenido" className="mesh page-enter mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-8 text-lg font-semibold tracking-tight">
        Cáele
      </Link>
      <div className="mb-4 flex items-end gap-2" aria-hidden>
        <Emoji3D name="handshake" size={92} priority />
        <Emoji3D name="taco" size={68} delay="0.4s" className="mb-1" />
      </div>
      <h1 className="display text-4xl">Crea tu cuenta</h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        El celular es para que CoDi te avise en tu app de banco. Puedes agregarlo después, en tu cuenta.
      </p>
      <AuthForm mode="signup" invite={query.invite} />
    </main>
  );
}
