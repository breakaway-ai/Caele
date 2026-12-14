import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { debtSentence, paidLine, paymentLine } from "@/lib/domain/balance";
import { categoryLabel } from "@/lib/domain/categories";
import { formatDay } from "@/lib/domain/time";
import { formatMXN } from "@/lib/domain/money";
import { AppError, db } from "@/lib/service/common";
import { groupDetail } from "@/lib/service/home";
import { knownFriends } from "@/lib/service/people";
import { codiBlock, codiBlockNote } from "@/lib/service/payments";
import { appUrl } from "@/lib/env";
import { Money } from "@/components/money";
import { SimplifySwitch } from "@/components/simplify-switch";
import { Button } from "@/components/ui/button";
import { addMemberAction } from "@/server/actions";
import { GroupExpenses, type ExpenseRowModel } from "./group-expenses";
import { GroupPeople } from "./group-people";

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const profile = await requireProfile();
  let data;
  try {
    data = await groupDetail(profile, id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
  const { group, people, expenses, payments, payers, shares } = data;
  const suggestions = await knownFriends(
    profile,
    { excludePersonIds: people.map((person) => person.id) },
  );
  const card = data.card;
  const me = data.me;
  const name = (personId: string) => people.find((person) => person.id === personId)?.displayName ?? "Alguien";
  const receiverProfiles = await Promise.all(
    people.map(async (person) => [person.id, person.profileId ? await db().profile(person.profileId) : null] as const),
  );
  const receiverOf = new Map(receiverProfiles);
  const yours = card.plan.filter((transfer) => transfer.fromId === me.id || transfer.toId === me.id);
  const others = card.plan.filter((transfer) => transfer.fromId !== me.id && transfer.toId !== me.id);
  const rows: ExpenseRowModel[] = expenses.map((expense) => {
    const expensePayers = payers.filter((payer) => payer.expenseId === expense.id);
    const shareCount = shares.filter((share) => share.expenseId === expense.id && share.amountCents > 0).length;
    return {
      id: expense.id,
      href: `/app/g/${group.id}/gasto/${expense.id}`,
      description: expense.description,
      meta: `${categoryLabel(expense.category)} · ${formatDay(expense.spentOn)}`,
      detail: paidLine({
        meId: me.id,
        payerIds: expensePayers.map((payer) => payer.personId),
        nameOf: name,
        mode: expense.splitMode,
        shareCount: shareCount || expensePayers.length,
      }),
      amountCents: expense.amountCents,
      canDelete: expensePayers.some((payer) => payer.personId === me.id) || group.createdBy === profile.id,
    };
  });
  const timeline = payments.filter((payment) => payment.status === "paid" || payment.status === "sent");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/app/grupos" className="text-sm text-muted-foreground">
            ← Grupos
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{group.name}</h1>
          <p className={card.yourCents === 0 ? "text-sm text-muted-foreground" : card.yourCents > 0 ? "text-sm text-primary" : "text-sm text-owe"}>
            {card.yourCents > 0 ? `Te deben ${formatMXN(card.yourCents)}` : card.yourCents < 0 ? `Debes ${formatMXN(-card.yourCents)}` : "Estás a mano en este grupo."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" render={<Link href={`/app/g/${group.id}/gasto`} />}>
            Agregar gasto
          </Button>
          <Button variant="outline" className="h-11" render={<Link href={`/app/g/${group.id}/ticket`} />}>
            Escanear ticket
          </Button>
        </div>
      </div>
      {query.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {query.error}
        </p>
      ) : null}

      <GroupPeople
        people={people.map((person) => ({ id: person.id, displayName: person.displayName, profileId: person.profileId }))}
        suggestions={suggestions}
        meId={me.id}
        inviteUrl={`${appUrl()}/unirse/${group.inviteToken}`}
        action={addMemberAction.bind(null, group.id)}
      />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(16rem,2fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold tracking-tight">Quién le debe a quién</h2>
            {card.plan.length === 0 ? (
              <p className="rounded-2xl border border-dashed px-4 py-6 text-sm text-muted-foreground">Nadie le debe a nadie. Cuando haya un gasto, aparece aquí.</p>
            ) : (
              <>
                <DebtList transfers={yours} meId={me.id} name={name} groupId={group.id} receiverOf={receiverOf} />
                {others.length > 0 ? (
                  <div className="mt-1">
                    <h3 className="text-sm text-muted-foreground">Entre otros</h3>
                    <div className="mt-2 opacity-80">
                      <DebtList transfers={others} meId={me.id} name={name} groupId={group.id} receiverOf={receiverOf} muted />
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold tracking-tight">Gastos</h2>
            <GroupExpenses rows={rows} back={`/app/g/${group.id}`} />
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold tracking-tight">Simplificar deudas</h2>
            <SimplifySwitch groupId={group.id} checked={group.simplifyDebts} showTitle={false} />
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold tracking-tight">Pagos</h2>
            {timeline.length === 0 ? (
              <p className="rounded-2xl border border-dashed px-4 py-6 text-sm text-muted-foreground">Cuando alguien pague, aparece aquí.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {timeline.map((payment) => (
                  <li key={payment.id}>
                    <Link href={`/app/pago/${payment.id}`} className="block rounded-2xl border bg-card px-4 py-3 text-sm">
                      {paymentLine({
                        meId: me.id,
                        debtorId: payment.debtorPersonId,
                        creditorId: payment.creditorPersonId,
                        debtorName: name(payment.debtorPersonId),
                        creditorName: name(payment.creditorPersonId),
                        amount: formatMXN(payment.amountCents),
                        method: payment.method,
                        status: payment.status,
                      })}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function DebtList({
  transfers,
  meId,
  name,
  groupId,
  receiverOf,
  muted = false,
}: {
  transfers: { fromId: string; toId: string; amountCents: number }[];
  meId: string;
  name: (id: string) => string;
  groupId: string;
  receiverOf: Map<string, { codiStatus: "none" | "pending" | "processing" | "active" | "error"; peyBankAccountId: string | null } | null>;
  muted?: boolean;
}) {
  if (transfers.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {transfers.map((transfer) => {
        const href = `/app/saldar?group=${groupId}&from=${transfer.fromId}&to=${transfer.toId}`;
        const sentence = debtSentence({
          meId,
          fromId: transfer.fromId,
          toId: transfer.toId,
          fromName: name(transfer.fromId),
          toName: name(transfer.toId),
          amount: formatMXN(transfer.amountCents),
        });
        const mine = transfer.fromId === meId || transfer.toId === meId;
        const block = codiBlock(receiverOf.get(transfer.toId) ?? null);
        const blocked = codiBlockNote(name(transfer.toId), block);
        return (
          <li key={`${transfer.fromId}-${transfer.toId}`} className="rounded-2xl border bg-card px-4 py-3">
            <p className={muted ? "text-sm text-muted-foreground" : "text-sm font-medium"}>{sentence}</p>
            {!muted ? (
              <p className="text-lg font-semibold tabular-nums">
                <Money cents={transfer.amountCents} />
              </p>
            ) : null}
            {blocked ? <p className="mt-2 text-sm text-muted-foreground">{blocked}</p> : null}
            {mine ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {block === "ready" ? (
                  transfer.fromId === meId ? (
                    <Button size="sm" render={<Link href={href} />}>
                      Pagar con CoDi
                    </Button>
                  ) : (
                    <Button size="sm" render={<Link href={href} />}>
                      Cobrar con CoDi
                    </Button>
                  )
                ) : (
                  <Button size="sm" disabled>
                    {transfer.fromId === meId ? "Pagar con CoDi" : "Cobrar con CoDi"}
                  </Button>
                )}
                <Button size="sm" variant="outline" render={<Link href={`${href}&cash=1`} />}>
                  Efectivo
                </Button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
