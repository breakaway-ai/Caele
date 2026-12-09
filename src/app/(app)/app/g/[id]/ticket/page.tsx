import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { aiModel } from "@/lib/env";
import { db } from "@/lib/service/common";
import { loadPerson } from "@/lib/service/people";
import { ItemizedTicket } from "@/components/itemized-ticket";

export const dynamic = "force-dynamic";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfile();
  const me = await loadPerson(profile);
  const members = await db().members(id);
  if (!members.some((member) => member.personId === me.id)) notFound();
  const people = await db().people(members.map((member) => member.personId));
  return (
    <div className="flex flex-col gap-4">
      <Link href={`/app/g/${id}`} className="text-sm text-muted-foreground">
        ← Volver al grupo
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Escanear ticket</h1>
        <p className="text-sm text-muted-foreground">Sube la cuenta, revisa cada platillo y elige quién lo pidió.</p>
      </div>
      <ItemizedTicket
        groupId={id}
        meId={me.id}
        aiEnabled={aiModel() !== null}
        people={people.map((person) => ({ id: person.id, name: person.displayName }))}
      />
    </div>
  );
}
