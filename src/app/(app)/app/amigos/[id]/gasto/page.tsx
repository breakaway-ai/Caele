import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { todayMX } from "@/lib/domain/time";
import { db } from "@/lib/service/common";
import { loadPerson } from "@/lib/service/people";
import { ExpenseForm } from "@/components/expense-form";
import { expenseAction } from "@/server/actions";

export default async function GastoAmigoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfile();
  const me = await loadPerson(profile);
  const [other, friends] = await Promise.all([db().person(id), db().friendships(profile.id)]);
  if (!other || other.id === me.id) notFound();
  if (!friends.some((row) => row.personId === other.id)) notFound();
  return (
    <div className="flex flex-col gap-4">
      <Link href={`/app/amigos/${other.id}`} className="text-sm text-muted-foreground">
        ← {other.displayName}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Gasto con {other.displayName}</h1>
      <ExpenseForm
        people={[
          { id: me.id, name: me.displayName },
          { id: other.id, name: other.displayName },
        ]}
        meId={me.id}
        groupId={null}
        submitLabel="Guardar gasto"
        action={expenseAction.bind(null, null)}
        initial={{
          description: "",
          amount: "",
          category: "comida",
          spentOn: todayMX(),
          notes: "",
          mode: "equal",
          involved: [me.id, other.id],
          payers: [{ id: me.id, amount: "" }],
          values: {},
        }}
      />
    </div>
  );
}
