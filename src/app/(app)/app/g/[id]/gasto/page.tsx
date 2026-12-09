import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { todayMX } from "@/lib/domain/time";
import { db } from "@/lib/service/common";
import { ensurePerson } from "@/lib/service/people";
import { ExpenseForm, type ExpenseInitial } from "@/components/expense-form";
import { expenseAction } from "@/server/actions";

export default async function NuevoGastoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfile();
  const me = await ensurePerson(profile);
  const member = await db().memberInGroup(id, me.id);
  if (!member) notFound();
  const members = await db().members(id);
  const people = await db().people(members.map((item) => item.personId));
  const initial: ExpenseInitial = {
    description: "",
    amount: "",
    category: "comida",
    spentOn: todayMX(),
    notes: "",
    mode: "equal",
    involved: people.map((person) => person.id),
    payers: [{ id: me.id, amount: "" }],
    values: {},
  };
  return (
    <div className="flex flex-col gap-4">
      <Link href={`/app/g/${id}`} className="text-sm text-muted-foreground">
        ← Volver al grupo
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Nuevo gasto</h1>
      <ExpenseForm
        people={people.map((person) => ({ id: person.id, name: person.displayName }))}
        meId={me.id}
        initial={initial}
        groupId={id}
        submitLabel="Guardar gasto"
        action={expenseAction.bind(null, null)}
      />
    </div>
  );
}
