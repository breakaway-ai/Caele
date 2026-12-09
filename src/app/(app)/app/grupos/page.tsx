import { Suspense } from "react";
import Link from "next/link";
import { requireProfile } from "@/lib/auth/current";
import { homeFor } from "@/lib/service/home";
import { BalanceFigure } from "@/components/money";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { Empty } from "../page";

export default function GruposPage() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Grupos</h1>
          <p className="text-sm text-muted-foreground">Viajes, depas, cenas. Cada uno con sus cuentas.</p>
        </div>
        <Button className="h-11" render={<Link href="/app/grupos/nuevo" />}>
          Nuevo
        </Button>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <GroupList />
      </Suspense>
    </div>
  );
}

async function GroupList() {
  const home = await homeFor(await requireProfile());
  return (
    <>
      {home.cards.length === 0 ? (
        <Empty art="taco" title="Sin grupos" body="El primero puede ser el depa o el viaje del fin de semana." href="/app/grupos/nuevo" cta="Crear grupo" />
      ) : (
        <ul className="flex flex-col gap-2">
          {home.cards.map((card) => (
            <li key={card.group.id}>
              <Link href={`/app/g/${card.group.id}`} className="lift flex items-center justify-between rounded-2xl border bg-card px-4 py-4">
                <span>
                  <span className="block font-medium">{card.group.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {card.people.map((person) => person.displayName.split(" ")[0]).join(", ")}
                  </span>
                </span>
                <BalanceFigure cents={card.yourCents} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
