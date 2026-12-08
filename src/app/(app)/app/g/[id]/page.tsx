import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { formatMXN } from "@/lib/domain/money";
import { formatDay } from "@/lib/domain/time";
import { categoryLabel } from "@/lib/domain/categories";
import { AppError, db } from "@/lib/service/common";
import { groupDetail } from "@/lib/service/groups";
import { addMemberAction, deleteExpenseAction, proposeAction } from "@/server/actions";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Avatar, ErrorNote } from "@/components/ui";
import { Submit } from "@/components/submit";

export default async function GrupoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const profile = await requireProfile();
  let detail;
  try {
    detail = await groupDetail(profile, id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
  const history = (await db().settlements(id)).filter((item) => item.status === "settled" || item.status === "cancelled");

  return (
    <div className="grid gap-4">
      <div>
        <p className="text-2xl">{detail.group.emoji}</p>
        <h1 className="display text-4xl">{detail.group.name}</h1>
      </div>
      <ErrorNote error={query.error} />

      <section className="cuenta">
        <div className="grid gap-2 p-4">
          <h2 className="font-extrabold">Saldos</h2>
          {detail.balances.map((row) => (
            <p key={row.memberId} className="flex justify-between text-sm">
              <span>{row.name.split(" ")[0]}</span>
              <span className={row.cents < 0 ? "font-extrabold text-bugambilia-deep" : row.cents > 0 ? "font-extrabold text-jade" : "text-tinta-suave"}>
                {row.cents === 0 ? "a mano" : row.cents < 0 ? `debe ${formatMXN(-row.cents)}` : `le deben ${formatMXN(row.cents)}`}
              </span>
            </p>
          ))}
          {detail.plan.length > 0 ? (
            <ul className="mt-2 grid gap-1 border-t border-dashed border-linea pt-2 text-sm">
              {detail.plan.map((row) => (
                <li key={`${row.fromId}-${row.toId}`}>
                  {row.fromName.split(" ")[0]} le paga {formatMXN(row.amountCents)} a {row.toName.split(" ")[0]}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-tinta-suave">Este grupo ya está a mano.</p>
          )}
          {detail.open ? (
            <Link className="btn btn-limon mt-2" href={`/app/g/${id}/resolucion/${detail.open.id}`}>
              Ver resolución
            </Link>
          ) : detail.plan.length > 0 ? (
            <form action={proposeAction}>
              <input type="hidden" name="groupId" value={id} />
              <Submit className="btn btn-primary btn-block">Proponer resolución</Submit>
            </form>
          ) : null}
        </div>
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold">Gastos</h2>
          <Link className="btn btn-noche" href={`/app/g/${id}/gasto`}>
            Apuntar
          </Link>
        </div>
        {detail.expenses.length === 0 ? <p className="text-sm text-tinta-suave">Todavía no hay gastos.</p> : null}
        <ul className="grid gap-2">
          {detail.expenses.map((expense) => (
            <li key={expense.id} className="card p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-extrabold">{expense.description}</p>
                  <p className="text-xs text-tinta-suave">
                    {categoryLabel(expense.category)} · {formatDay(expense.spentOn)} · pagó {expense.payerName.split(" ")[0]}
                  </p>
                </div>
                <p className="figure text-lg">{formatMXN(expense.amountCents)}</p>
              </div>
              <div className="mt-2 flex gap-3 text-sm font-bold">
                <Link href={`/app/g/${id}/gasto/${expense.id}`}>Editar</Link>
                <ConfirmSubmit
                  action={deleteExpenseAction}
                  message={`¿Borrar ${expense.description}?`}
                  fields={{ expenseId: expense.id }}
                  className="cursor-pointer border-0 bg-transparent p-0 font-bold text-bugambilia-deep"
                >
                  Borrar
                </ConfirmSubmit>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-2">
        <h2 className="font-extrabold">Personas</h2>
        <ul className="grid gap-2">
          {detail.members.map((member) => (
            <li key={member.id} className="flex items-center gap-3">
              <Avatar name={member.displayName} seed={member.phone10} />
              <div>
                <p className="font-bold">{member.displayName}</p>
                <p className="text-xs text-tinta-suave">{member.profileId ? "Tiene cuenta" : "Solo WhatsApp"}</p>
              </div>
            </li>
          ))}
        </ul>
        <form action={addMemberAction} className="card grid gap-2 p-3">
          <input type="hidden" name="groupId" value={id} />
          <p className="text-sm font-extrabold">Sumar a alguien</p>
          <input className="field" name="name" required placeholder="Nombre" />
          <input className="field" name="phone" required inputMode="tel" placeholder="Celular a 10 dígitos" />
          <Submit className="btn btn-ghost">Agregar</Submit>
        </form>
      </section>

      {history.length > 0 ? (
        <section>
          <h2 className="font-extrabold">Resoluciones pasadas</h2>
          <ul className="mt-2 grid gap-1 text-sm">
            {history.map((item) => (
              <li key={item.id}>
                <Link href={`/app/g/${id}/resolucion/${item.id}`}>
                  {item.status === "settled" ? "Saldada" : "Cancelada"} · {formatDay(item.createdAt.slice(0, 10))}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
