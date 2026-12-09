import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { formatMXN } from "@/lib/domain/money";
import { homeFor } from "@/lib/service/home";
import { Button } from "@/components/ui/button";

export default async function AmigoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfile();
  const home = await homeFor(profile);
  const friend = home.friends.find((item) => item.person.id === id) ?? null;
  const person = friend?.person ?? home.people.get(id);
  if (!person || person.id === home.me.id) notFound();
  const cents = friend?.cents ?? 0;
  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/amigos" className="text-sm text-muted-foreground">
        ← Amigos
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{person.displayName}</h1>
        <p className="text-sm text-muted-foreground">{person.email ?? person.phone10 ?? "Sin correo ni celular"}</p>
      </div>
      <div className="rounded-2xl border bg-card p-5">
        <p className="text-sm text-muted-foreground">{cents > 0 ? "Te debe" : cents < 0 ? "Le debes" : "Están a mano"}</p>
        <p className="text-3xl font-semibold tabular-nums">{formatMXN(Math.abs(cents))}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {(friend?.lines ?? []).map((line, index) => {
          const youOwe = line.cents < 0;
          const from = youOwe ? home.me.id : person.id;
          const to = youOwe ? person.id : home.me.id;
          const href = `/app/saldar?group=${line.groupId ?? ""}&from=${from}&to=${to}`;
          return (
            <li key={`${line.groupId}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
              <span>
                <span className="block text-sm font-medium">{line.groupName ?? "Sin grupo"}</span>
                <span className="text-sm text-muted-foreground">
                  {youOwe ? `Le debes ${formatMXN(-line.cents)}` : `Te debe ${formatMXN(line.cents)}`}
                </span>
              </span>
              <Button size="sm" render={<Link href={href} />}>
                {youOwe ? "Pagar" : "Cobrar"}
              </Button>
            </li>
          );
        })}
      </ul>
      {(friend?.lines.length ?? 0) === 0 ? (
        <p className="text-sm text-muted-foreground">No hay deudas entre ustedes. Un gasto en un grupo compartido aparece aquí.</p>
      ) : null}
      <Button variant="outline" render={<Link href={`/app/amigos/${person.id}/gasto`} />}>
        Gasto solo entre ustedes
      </Button>
    </div>
  );
}
