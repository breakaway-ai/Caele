"use client";

import { useState } from "react";
import { CATEGORIES } from "@/lib/domain/categories";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import { computeShares, SplitError, type SplitMode } from "@/lib/domain/split";
import { todayMX } from "@/lib/domain/time";
import { saveExpenseAction } from "@/server/actions";
import { Submit } from "./submit";

type Person = { id: string; name: string };

export function ExpenseForm({
  groupId,
  members,
  yourMemberId,
  expense,
  initialShares,
}: {
  groupId: string;
  members: Person[];
  yourMemberId: string;
  expense?: {
    id: string;
    payerMemberId: string;
    amountCents: number;
    description: string;
    category: string;
    spentOn: string;
    splitMode: SplitMode;
  };
  initialShares?: { memberId: string; exactCents: number | null; percentBps: number | null; shareUnits: number | null }[];
}) {
  const [mode, setMode] = useState<SplitMode>(expense?.splitMode ?? "equal");
  const [selected, setSelected] = useState<string[]>(
    initialShares?.map((share) => share.memberId) ?? members.map((member) => member.id),
  );
  const [amount, setAmount] = useState(expense ? (expense.amountCents / 100).toFixed(2) : "");
  const [exact, setExact] = useState<Record<string, string>>(() =>
    Object.fromEntries((initialShares ?? []).map((share) => [share.memberId, share.exactCents != null ? (share.exactCents / 100).toFixed(2) : ""])),
  );
  const [percent, setPercent] = useState<Record<string, string>>(() =>
    Object.fromEntries((initialShares ?? []).map((share) => [share.memberId, share.percentBps != null ? String(share.percentBps / 100) : ""])),
  );
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries((initialShares ?? []).map((share) => [share.memberId, share.shareUnits != null ? String(share.shareUnits) : "1"])),
  );

  const parts = selected.map((memberId) => ({
    memberId,
    exactCents: mode === "exact" ? (parsePesos(exact[memberId] ?? "") ?? undefined) : undefined,
    percent: mode === "percent" ? Number(percent[memberId] ?? "") : undefined,
    shares: mode === "shares" ? Number(weights[memberId] ?? "0") : undefined,
  }));

  const cents = parsePesos(amount);
  let preview: { error: string; rows: { memberId: string; amountCents: number }[] };
  if (cents === null || cents <= 0 || selected.length === 0) {
    preview = { error: "", rows: [] };
  } else {
    try {
      preview = { error: "", rows: computeShares(cents, mode, parts) };
    } catch (error) {
      preview = { error: error instanceof SplitError ? error.message : "Revisa la división.", rows: [] };
    }
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <form action={saveExpenseAction} className="grid gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      {expense ? <input type="hidden" name="expenseId" value={expense.id} /> : null}
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="parts" value={JSON.stringify(parts)} />

      <label className="label">
        ¿Qué fue?
        <input className="field" name="description" required maxLength={80} defaultValue={expense?.description} placeholder="Tacos, renta, Uber…" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">
          Monto
          <input className="field" name="amount" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="450.00" />
        </label>
        <label className="label">
          Fecha
          <input className="field" type="date" name="spentOn" required defaultValue={expense?.spentOn ?? todayMX()} />
        </label>
      </div>
      <label className="label">
        Categoría
        <select className="field" name="category" defaultValue={expense?.category ?? "comida"}>
          {CATEGORIES.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
            </option>
          ))}
        </select>
      </label>
      <label className="label">
        ¿Quién pagó?
        <select className="field" name="payerMemberId" defaultValue={expense?.payerMemberId ?? yourMemberId}>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="grid gap-2">
        <legend className="text-sm font-bold">¿Cómo se parte?</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["equal", "Igual"],
              ["exact", "Montos"],
              ["percent", "Porcentaje"],
              ["shares", "Partes"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" className="chip" aria-pressed={mode === value} onClick={() => setMode(value)}>
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="text-sm font-bold">¿Entre quiénes?</legend>
        {members.map((member) => {
          const on = selected.includes(member.id);
          return (
            <div key={member.id} className="flex items-center gap-2">
              <button type="button" className="chip" aria-pressed={on} onClick={() => toggle(member.id)}>
                {member.name}
              </button>
              {on && mode === "exact" ? (
                <input
                  className="field"
                  inputMode="decimal"
                  aria-label={`Monto de ${member.name}`}
                  value={exact[member.id] ?? ""}
                  onChange={(event) => setExact({ ...exact, [member.id]: event.target.value })}
                  placeholder="0.00"
                />
              ) : null}
              {on && mode === "percent" ? (
                <input
                  className="field"
                  inputMode="decimal"
                  aria-label={`Porcentaje de ${member.name}`}
                  value={percent[member.id] ?? ""}
                  onChange={(event) => setPercent({ ...percent, [member.id]: event.target.value })}
                  placeholder="%"
                />
              ) : null}
              {on && mode === "shares" ? (
                <input
                  className="field"
                  inputMode="numeric"
                  aria-label={`Partes de ${member.name}`}
                  value={weights[member.id] ?? "1"}
                  onChange={(event) => setWeights({ ...weights, [member.id]: event.target.value })}
                  placeholder="1"
                />
              ) : null}
            </div>
          );
        })}
      </fieldset>

      <div className="card p-3">
        <p className="text-sm font-bold">Así quedaría</p>
        {preview.error ? <p className="mt-1 text-sm text-bugambilia-deep">{preview.error}</p> : null}
        <ul className="mt-2 grid gap-1 text-sm">
          {preview.rows.map((row) => (
            <li key={row.memberId} className="flex justify-between">
              <span>{members.find((member) => member.id === row.memberId)?.name}</span>
              <span className="font-bold">{formatMXN(row.amountCents)}</span>
            </li>
          ))}
        </ul>
      </div>
      <Submit className="btn btn-primary btn-block">{expense ? "Guardar cambios" : "Apuntar gasto"}</Submit>
    </form>
  );
}
