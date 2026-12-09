import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { categoryLabel } from "@/lib/domain/categories";
import { formatDay } from "@/lib/domain/time";
import { formatMXN } from "@/lib/domain/money";
import { AppError } from "@/lib/service/common";
import { groupDetail } from "@/lib/service/home";
import { appUrl } from "@/lib/env";
import { CopyButton } from "@/components/copy-button";
import { Money } from "@/components/money";
import { SimplifySwitch } from "@/components/simplify-switch";
import { Button } from "@/components/ui/button";
import { addMemberAction, deleteExpenseAction } from "@/server/actions";
import { MemberForm } from "./member-form";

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
  const { group, people, expenses } = data;
  const card = data.card ?? { plan: [], yourCents: 0, people };
  const me = data.me;
  const name = (personId: string) => people.find((person) => person.id === personId)?.displayName ?? "Alguien";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/app/grupos" className="text-sm text-muted-foreground">
          ← Grupos
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{group.name}</h1>
        <p className={card.yourCents === 0 ? "text-sm text-muted-foreground" : card.yourCents > 0 ? "text-sm text-primary" : "text-sm text-rose-700 dark:text-rose-300"}>
          {card.yourCents > 0 ? `Te deben ${formatMXN(card.yourCents)}` : card.yourCents < 0 ? `Debes ${formatMXN(-card.yourCents)}` : "Estás a mano en este grupo."}
        </p>
      </div>
      {query.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {query.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <CopyButton value={`${appUrl()}/unirse/${group.inviteToken}`} label="Copiar enlace de invitación" />
        <Button className="h-11" render={<Link href={`/app/g/${group.id}/ticket`} />}>
          Escanear ticket
        </Button>
        <Button variant="outline" className="h-11" render={<Link href={`/app/g/${group.id}/gasto`} />}>
          Agregar gasto
        </Button>
      </div>
      <SimplifySwitch groupId={group.id} checked={group.simplifyDebts} />

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{group.simplifyDebts ? "Para quedar a mano" : "Deudas de cada gasto"}</h2>
        {card.plan.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-4 py-6 text-sm text-muted-foreground">Nadie le debe a nadie. Cuando haya un gasto, aparece aquí.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {card.plan.map((transfer) => {
              const href = `/app/saldar?group=${group.id}&from=${transfer.fromId}&to=${transfer.toId}`;
              return (
                <li key={`${transfer.fromId}-${transfer.toId}`} className="rounded-2xl border bg-card px-4 py-3">
                  <p className="text-sm">
                    <span className="font-medium">{name(transfer.fromId)}</span>
                    <span className="text-muted-foreground"> le debe a </span>
                    <span className="font-medium">{name(transfer.toId)}</span>
                  </p>
                  <p className="text-lg font-semibold tabular-nums">
                    <Money cents={transfer.amountCents} />
                  </p>
                  {transfer.fromId === me.id || transfer.toId === me.id ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {transfer.fromId === me.id ? (
                        <Button size="sm" render={<Link href={href} />}>
                          Pagar con CoDi
                        </Button>
                      ) : (
                        <Button size="sm" render={<Link href={href} />}>
                          Cobrar con CoDi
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
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Gastos</h2>
        {expenses.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay gastos.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {expenses.map((expense) => (
              <li key={expense.id} className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
                <Link href={`/app/g/${group.id}/gasto/${expense.id}`} className="min-w-0">
                  <span className="block truncate font-medium">{expense.description}</span>
                  <span className="text-xs text-muted-foreground">
                    {categoryLabel(expense.category)} · {formatDay(expense.spentOn)}
                  </span>
                </Link>
                <div className="flex items-center gap-2">
                  <span className="font-semibold tabular-nums">
                    <Money cents={expense.amountCents} />
                  </span>
                  <form action={deleteExpenseAction.bind(null, expense.id, `/app/g/${group.id}`)}>
                    <Button type="submit" variant="ghost" size="sm">
                      Borrar
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Personas</h2>
        <ul className="flex flex-wrap gap-2">
          {people.map((person) => (
            <li key={person.id} className="rounded-full border bg-card px-3 py-1.5 text-sm">
              {person.displayName}
              {!person.profileId ? <span className="text-muted-foreground"> · sin cuenta</span> : null}
            </li>
          ))}
        </ul>
        <MemberForm action={addMemberAction.bind(null, group.id)} />
      </section>
    </div>
  );
}
