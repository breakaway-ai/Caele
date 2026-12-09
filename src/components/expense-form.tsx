"use client";

import { useState } from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { CATEGORIES } from "@/lib/domain/categories";
import type { SplitMode } from "@/lib/domain/split";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

export type ExpensePerson = { id: string; name: string };

export type ExpenseInitial = {
  description: string;
  amount: string;
  category: string;
  spentOn: string;
  notes: string;
  mode: SplitMode;
  involved: string[];
  payers: { id: string; amount: string }[];
  values: Record<string, string>;
};

const modes: { id: SplitMode; label: string }[] = [
  { id: "equal", label: "Igual" },
  { id: "exact", label: "Montos" },
  { id: "percent", label: "%" },
  { id: "shares", label: "Partes" },
];

export function ExpenseForm({
  people,
  meId,
  action,
  initial,
  submitLabel,
  groupId,
  receiptHref,
}: {
  people: ExpensePerson[];
  meId: string;
  action: (state: { error: string }, formData: FormData) => Promise<{ error: string }>;
  initial: ExpenseInitial;
  submitLabel: string;
  groupId: string | null;
  receiptHref?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, { error: "" });
  const [description, setDescription] = useState(initial.description);
  const [amount, setAmount] = useState(initial.amount);
  const [category, setCategory] = useState(initial.category);
  const [spentOn, setSpentOn] = useState(initial.spentOn);
  const [notes, setNotes] = useState(initial.notes);
  const [mode, setMode] = useState<SplitMode>(initial.mode);
  const [involved, setInvolved] = useState<string[]>(initial.involved.length ? initial.involved : people.map((person) => person.id));
  const [multi, setMulti] = useState(initial.payers.length > 1);
  const [payerId, setPayerId] = useState(initial.payers[0]?.id ?? meId);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(
    Object.fromEntries(initial.payers.map((payer) => [payer.id, payer.amount])),
  );
  const [values, setValues] = useState<Record<string, string>>(initial.values);
  const [scan, setScan] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  function toggle(list: string[], id: string, on: boolean) {
    const next = on ? [...new Set([...list, id])] : list.filter((item) => item !== id);
    return next;
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setScanning(true);
    setScan(null);
    const body = new FormData();
    body.set("image", file);
    try {
      const res = await fetch("/api/recibos", { method: "POST", body });
      const json = (await res.json()) as {
        error?: string;
        amount?: string;
        description?: string;
        category?: string;
        spentOn?: string | null;
        notes?: string | null;
      };
      if (json.amount) setAmount(json.amount);
      if (json.description) setDescription(json.description);
      if (json.category) setCategory(json.category);
      if (json.spentOn) setSpentOn(json.spentOn);
      if (json.notes) setNotes(json.notes);
      setScan(json.error ?? "Leímos el ticket. Revisa el monto antes de guardar.");
    } catch {
      setScan("No pudimos leer la foto. Llena el gasto a mano.");
    } finally {
      setScanning(false);
    }
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {groupId ? <input type="hidden" name="groupId" value={groupId} /> : null}
      <input type="hidden" name="mode" value={mode} />
      {state.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="rounded-2xl border border-dashed bg-card p-4">
        <Label htmlFor="receipt">Foto del ticket</Label>
        <p className="mt-1 mb-3 text-sm text-muted-foreground">
          Si la lectura con IA está activa, llena el monto y la descripción. Para partir cada platillo, usa escanear ticket.
        </p>
        {groupId ? (
          <Link href={`/app/g/${groupId}/ticket`} className="mb-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">
            Dividir por platillo
          </Link>
        ) : null}
        <Input
          id="receipt"
          name="receipt"
          type="file"
          accept="image/*"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
        {scanning ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Leyendo el ticket…
          </p>
        ) : null}
        {scan ? <p className="mt-2 text-sm">{scan}</p> : null}
        {receiptHref ? (
          <a className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href={receiptHref}>
            Ver recibo guardado
          </a>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="description">Descripción</Label>
          <Input id="description" name="description" value={description} onChange={(event) => setDescription(event.target.value)} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="amount">Monto (MXN)</Label>
          <Input id="amount" name="amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="spentOn">Fecha</Label>
          <Input id="spentOn" name="spentOn" type="date" value={spentOn} onChange={(event) => setSpentOn(event.target.value)} required />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="category">Categoría</Label>
          <select
            id="category"
            name="category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-11 rounded-lg border border-input bg-transparent px-3 text-sm"
          >
            {CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="notes">Nota</Label>
          <Textarea id="notes" name="notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Opcional" />
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium">¿Quién pagó?</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={multi} onChange={(event) => setMulti(event.target.checked)} />
          Varias personas
        </label>
        {multi ? (
          people.map((person) => (
            <label key={person.id} className="grid grid-cols-[1fr_8rem] items-center gap-2 text-sm">
              <span>{person.name}</span>
              <Input
                name={`payerAmount_${person.id}`}
                inputMode="decimal"
                placeholder="0.00"
                aria-label={`Monto que pagó ${person.name}`}
                value={payerAmounts[person.id] ?? ""}
                onChange={(event) => setPayerAmounts({ ...payerAmounts, [person.id]: event.target.value })}
              />
            </label>
          ))
        ) : (
          <div className="flex flex-wrap gap-2">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                aria-pressed={payerId === person.id}
                onClick={() => setPayerId(person.id)}
                className={cn(
                  "rounded-full border px-3 py-2 text-sm font-medium",
                  payerId === person.id ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                )}
              >
                {person.name}
              </button>
            ))}
            <input type="hidden" name="payerId" value={payerId} />
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium">¿Cómo se parte?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Modo de división">
          {modes.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={mode === item.id}
              onClick={() => setMode(item.id)}
              className={cn(
                "rounded-full border px-3 py-2 text-sm font-medium",
                mode === item.id ? "border-primary bg-primary text-primary-foreground" : "bg-card",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {people.map((person) => {
            const on = involved.includes(person.id);
            return (
              <div key={person.id} className="grid grid-cols-[auto_1fr_7rem] items-center gap-2">
                <input
                  type="checkbox"
                  name={`in_${person.id}`}
                  checked={on}
                  aria-label={`Incluir a ${person.name}`}
                  onChange={(event) => setInvolved(toggle(involved, person.id, event.target.checked))}
                />
                <span className="text-sm">{person.name}</span>
                {mode !== "equal" ? (
                  <Input
                    name={`${mode}_${person.id}`}
                    inputMode="decimal"
                    disabled={!on}
                    aria-label={mode === "percent" ? `Porcentaje de ${person.name}` : mode === "shares" ? `Partes de ${person.name}` : `Monto de ${person.name}`}
                    value={values[`${mode}_${person.id}`] ?? ""}
                    onChange={(event) => setValues({ ...values, [`${mode}_${person.id}`]: event.target.value })}
                  />
                ) : (
                  <span className="text-right text-xs text-muted-foreground">{on ? "parte igual" : "fuera"}</span>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <Button type="submit" disabled={pending} className="h-11">
        {pending ? "Guardando…" : submitLabel}
      </Button>
    </form>
  );
}
