import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export default async function RegistroPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const query = await searchParams;
  return (
    <main id="contenido" className="mesh mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-8 text-lg font-semibold tracking-tight">
        Cáele
      </Link>
      <h1 className="display text-4xl">Crea tu cuenta</h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        El celular es para que CoDi te avise en tu app de banco. Puedes agregarlo después, en tu cuenta.
      </p>
      <AuthForm mode="signup" invite={query.invite} />
    </main>
  );
}
