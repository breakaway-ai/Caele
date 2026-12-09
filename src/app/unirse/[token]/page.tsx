import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { currentProfile } from "@/lib/auth/current";
import { db } from "@/lib/service/common";
import { joinByInvite } from "@/lib/service/groups";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function UnirsePage({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const group = await db().groupByInvite(token);
  if (!group) notFound();
  const profile = await currentProfile();
  if (profile) {
    const joined = await joinByInvite(profile, token);
    redirect(`/app/g/${joined.id}`);
  }
  return (
    <main id="contenido" className="mesh mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12">
      <p className="text-sm font-medium text-primary">Invitación</p>
      <h1 className="display mt-2 text-4xl">{group.name}</h1>
      <p className="mt-3 text-muted-foreground">
        Crea tu cuenta o entra. Si ya te habían agregado con tu correo o tu celular, este enlace reclama tu lugar y ves los gastos.
      </p>
      <div className="mt-6 flex flex-col gap-2">
        <Button className="h-11" render={<Link href={`/registro?invite=${token}`} />}>
          Crear cuenta y unirme
        </Button>
        <Button variant="outline" className="h-11" render={<Link href={`/entrar?invite=${token}`} />}>
          Ya tengo cuenta
        </Button>
      </div>
    </main>
  );
}
