import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { db } from "@/lib/service/common";
import { loadPerson } from "@/lib/service/people";
import { ExpenseForm, type ExpenseInitial } from "@/components/expense-form";
import { ReceiptBreakdown } from "@/components/receipt-breakdown";
import { expenseAction } from "@/server/actions";

function pesos(cents: number) {
  return (cents / 100).toFixed(2);
}

export default async function EditarGastoPage({
  params,
}: {
  params: Promise<{ id: string; expenseId: string }>;
}) {
  const { id, expenseId } = await params;
  const profile = await requireProfile();
  const me = await loadPerson(profile);
  const [expense, members] = await Promise.all([db().expense(expenseId), db().members(id)]);
  if (!expense || expense.deletedAt || expense.groupId !== id) notFound();
  if (!members.some((member) => member.personId === me.id)) notFound();
  const [people, payers, shares, receipt] = await Promise.all([
    db().people(members.map((item) => item.personId)),
    db().payersFor([expense.id]),
    db().sharesFor([expense.id]),
    db().receiptFor(expense.id),
  ]);
  const values: Record<string, string> = {};
  for (const share of shares) {
    if (share.exactCents !== null) values[`exact_${share.personId}`] = pesos(share.exactCents);
    if (share.percentBps !== null) values[`percent_${share.personId}`] = String(share.percentBps / 100);
    if (share.shareUnits !== null) values[`shares_${share.personId}`] = String(share.shareUnits);
  }
  const initial: ExpenseInitial = {
    description: expense.description,
    amount: pesos(expense.amountCents),
    category: expense.category,
    spentOn: expense.spentOn,
    notes: expense.notes ?? "",
    mode: expense.splitMode,
    involved: shares.map((share) => share.personId),
    payers: payers.map((payer) => ({ id: payer.personId, amount: pesos(payer.amountCents) })),
    values,
  };
  return (
    <div className="flex flex-col gap-4">
      <Link href={`/app/g/${id}`} className="text-sm text-muted-foreground">
        ← Volver al grupo
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{expense.description}</h1>
      {receipt ? (
        <ReceiptBreakdown
          showHeading={Boolean(receipt.header.merchant && receipt.header.merchant !== expense.description)}
          receipt={receipt}
          imageHref={expense.receiptPath ? `/api/recibos/${expense.id}` : null}
          people={people.map((person) => ({ id: person.id, name: person.displayName }))}
        />
      ) : null}
      <ExpenseForm
        people={people.map((person) => ({ id: person.id, name: person.displayName }))}
        meId={me.id}
        initial={initial}
        groupId={id}
        submitLabel="Guardar cambios"
        action={expenseAction.bind(null, expense.id)}
        receiptHref={expense.receiptPath ? `/api/recibos/${expense.id}` : null}
      />
    </div>
  );
}
