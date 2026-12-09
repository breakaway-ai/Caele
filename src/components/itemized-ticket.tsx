"use client";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import { Camera, Plus, Trash2 } from "lucide-react";
import { saveTicketAction } from "@/server/ticket-action";
import { SAMPLE_TICKET } from "@/lib/domain/sample-ticket";
import { settleItemized, tipFromPercent } from "@/lib/domain/itemized";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import type { SplitMode } from "@/lib/domain/split";
import { CATEGORIES } from "@/lib/domain/categories";
import { todayMX } from "@/lib/domain/time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "cn";

type PersonOpt = { id: string; name: string };
type ItemDraft = {
  id: string;
  name: string;
  quantity: string;
  line: string;
  people: string[];
  units: Record<string, string>;
};

const modes: { id: "itemized" | SplitMode; label: string }[] = [
  { id: "itemized", label: "Por platillo" },
  { id: "equal", label: "Igual" },
  { id: "exact", label: "Montos" },
  { id: "percent", label: "%" },
  { id: "shares", label: "Partes" },
];

function pesos(cents: number) {
  return (cents / 100).toFixed(2);
}

function blankItem(): ItemDraft {
  return { id: crypto.randomUUID(), name: "", quantity: "1", line: "", people: [], units: {} };
}

export function ItemizedTicket({
  groupId,
  people,
  meId,
  aiEnabled,
}: {
  groupId: string;
  people: PersonOpt[];
  meId: string;
  aiEnabled: boolean;
}) {
  const action = saveTicketAction.bind(null, groupId);
  const [state, formAction, pending] = useActionState(action, { error: "" });
  const [merchant, setMerchant] = useState("");
  const [spentOn, setSpentOn] = useState(todayMX());
  const [category, setCategory] = useState("comida");
  const [notes, setNotes] = useState("");
  const [total, setTotal] = useState("");
  const [tax, setTax] = useState("");
  const [tip, setTip] = useState("");
  const [discount, setDiscount] = useState("");
  const [adjustmentMode, setAdjustmentMode] = useState<"proportional" | "even">("proportional");
  const [splitMode, setSplitMode] = useState<"itemized" | SplitMode>("itemized");
  const [payerId, setPayerId] = useState(meId);
  const [items, setItems] = useState<ItemDraft[]>([blankItem()]);
  const [involved, setInvolved] = useState<string[]>(people.map((person) => person.id));
  const [classic, setClassic] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<string | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(aiEnabled ? null : "Sin lectura automática. Puedes capturar los platillos a mano.");
  const [scanning, setScanning] = useState(false);

  const model = useMemo(() => {
    const lines = items
      .map((item) => ({
        id: item.id,
        name: item.name.trim() || "Platillo",
        quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
        lineCents: parsePesos(item.line) ?? 0,
      }))
      .filter((item) => item.lineCents > 0);
    const assignments = items.flatMap((item) => {
      const quantity = Math.max(1, Math.round(Number(item.quantity) || 1));
      const usingUnits = quantity > 1 && item.people.some((id) => (item.units[id] ?? "") !== "");
      return item.people.map((personId) => ({
        itemId: item.id,
        personId,
        units: usingUnits ? Math.max(0, Math.round(Number(item.units[personId]) || 0)) : null,
      }));
    });
    return settleItemized({
      items: lines,
      assignments,
      taxCents: parsePesos(tax) ?? 0,
      tipCents: parsePesos(tip) ?? 0,
      discountCents: parsePesos(discount) ?? 0,
      totalCents: parsePesos(total) ?? 0,
      mode: adjustmentMode,
    });
  }, [items, tax, tip, discount, total, adjustmentMode]);

  const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? "Alguien";

  function patchItem(id: string, patch: Partial<ItemDraft>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function togglePerson(item: ItemDraft, personId: string) {
    const on = item.people.includes(personId);
    const peopleNext = on ? item.people.filter((id) => id !== personId) : [...item.people, personId];
    const units = { ...item.units };
    if (on) delete units[personId];
    patchItem(item.id, { people: peopleNext, units });
  }

  function everyone(item: ItemDraft) {
    const quantity = Math.max(1, Math.round(Number(item.quantity) || 1));
    const units: Record<string, string> = {};
    if (quantity > 1) {
      const base = Math.floor(quantity / people.length);
      let extra = quantity - base * people.length;
      for (const person of people) {
        const mine = base + (extra > 0 ? 1 : 0);
        if (extra > 0) extra -= 1;
        if (mine > 0) units[person.id] = String(mine);
      }
    }
    patchItem(item.id, { people: people.map((person) => person.id), units });
  }

  function assignAllTo(personId: string) {
    setItems((current) =>
      current.map((item) => ({
        ...item,
        people: [personId],
        units: {},
      })),
    );
  }

  function loadSample() {
    setMerchant(SAMPLE_TICKET.merchant);
    setSpentOn(SAMPLE_TICKET.spentOn);
    setCategory(SAMPLE_TICKET.category);
    setTotal(pesos(SAMPLE_TICKET.totalCents));
    setTax(pesos(SAMPLE_TICKET.taxCents));
    setTip(pesos(SAMPLE_TICKET.tipCents));
    setDiscount("");
    setItems(
      SAMPLE_TICKET.items.map((item) => ({
        id: crypto.randomUUID(),
        name: item.name,
        quantity: String(item.quantity),
        line: pesos(item.lineCents),
        people: [],
        units: {},
      })),
    );
    setScanNote("Ticket de ejemplo listo. Asigna cada platillo.");
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    if (!aiEnabled) {
      setScanNote("La foto se guardará con el gasto. Captura los platillos a mano o usa el ejemplo.");
      return;
    }
    setScanning(true);
    setScanNote(null);
    const body = new FormData();
    body.set("image", file);
    try {
      const response = await fetch("/api/recibos", { method: "POST", body });
      const json = (await response.json()) as {
        error?: string;
        merchant?: string;
        description?: string;
        category?: string;
        spentOn?: string | null;
        total?: string;
        tax?: string;
        tip?: string;
        discount?: string;
        items?: { name: string; quantity: number; line: string }[];
      };
      if (json.merchant) setMerchant(json.merchant);
      if (json.category) setCategory(json.category);
      if (json.spentOn) setSpentOn(json.spentOn);
      if (json.total) setTotal(json.total);
      if (json.tax) setTax(json.tax);
      if (json.tip) setTip(json.tip);
      if (json.discount) setDiscount(json.discount);
      if (json.items && json.items.length > 0) {
        setItems(
          json.items.map((item) => ({
            id: crypto.randomUUID(),
            name: item.name,
            quantity: String(item.quantity),
            line: item.line,
            people: [],
            units: {},
          })),
        );
      }
      setScanNote(json.error ?? "Revisa los platillos. Si el total no cuadra, corrige el precio.");
    } catch {
      setScanNote("No pudimos leer la foto. Captura los platillos a mano.");
    } finally {
      setScanning(false);
    }
  }

  const payload = {
    merchant,
    description: merchant,
    category,
    spentOn,
    notes,
    total,
    tax,
    tip,
    discount,
    adjustmentMode,
    splitMode,
    payerId,
    items: items.map((item) => ({ id: item.id, name: item.name, quantity: Number(item.quantity) || 1, line: item.line })),
    assignments: items.flatMap((item) => {
      const quantity = Math.max(1, Math.round(Number(item.quantity) || 1));
      const usingUnits = quantity > 1 && item.people.some((id) => (item.units[id] ?? "") !== "");
      return item.people.map((personId) => ({
        itemId: item.id,
        personId,
        units: usingUnits ? Number(item.units[personId] || 0) : null,
      }));
    }),
    involved,
    exact: splitMode === "exact" ? classic : {},
    percent: splitMode === "percent" ? classic : {},
    shares: splitMode === "shares" ? classic : {},
  };

  const blocked = splitMode === "itemized" && (model.differenceCents !== 0 || model.unassignedCents !== 0 || (parsePesos(total) ?? 0) <= 0);

  return (
    <form action={formAction} className="flex flex-col gap-6 pb-8">
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />
      {state.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <section className="rounded-3xl border border-dashed bg-card p-4">
        <Label htmlFor="receipt" className="text-base">
          Foto del ticket
        </Label>
        <p className="mt-1 text-sm text-muted-foreground">
          {aiEnabled ? "La leemos y proponemos los platillos. Tú confirmas antes de guardar." : "Sin llave de IA la foto se guarda y los platillos se capturan a mano."}
        </p>
        <div className="mt-3 flex flex-col gap-3">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Vista previa del ticket" className="max-h-72 w-full rounded-2xl object-contain bg-white" />
          ) : null}
          <Input id="receipt" name="receipt" type="file" accept="image/*" capture="environment" onChange={(event) => void onFile(event.target.files?.[0])} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={loadSample}>
              <Camera /> Ticket de ejemplo
            </Button>
          </div>
          {scanning ? <p className="text-sm text-muted-foreground">Leyendo el ticket…</p> : null}
          {scanNote ? <p className="text-sm">{scanNote}</p> : null}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="merchant">Comercio</Label>
          <Input id="merchant" value={merchant} onChange={(event) => setMerchant(event.target.value)} placeholder="Taquería El Pastor" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="spentOn">Fecha</Label>
          <Input id="spentOn" type="date" value={spentOn} onChange={(event) => setSpentOn(event.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="category">Categoría</Label>
          <select id="category" value={category} onChange={(event) => setCategory(event.target.value)} className="h-11 rounded-lg border border-input bg-transparent px-3 text-sm">
            {CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="payer">¿Quién pagó el ticket?</Label>
          <select id="payer" value={payerId} onChange={(event) => setPayerId(event.target.value)} className="h-11 rounded-lg border border-input bg-transparent px-3 text-sm">
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="total">Total del ticket</Label>
          <Input id="total" inputMode="decimal" value={total} onChange={(event) => setTotal(event.target.value)} />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="notes">Nota</Label>
          <Input id="notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Opcional" />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Platillos</h2>
          <Button type="button" variant="outline" size="sm" onClick={() => setItems((current) => [...current, blankItem()])}>
            <Plus /> Agregar
          </Button>
        </div>
        {items.map((item, index) => {
          const quantity = Math.max(1, Math.round(Number(item.quantity) || 1));
          return (
            <article key={item.id} className="rounded-3xl border bg-card p-4">
              <div className="grid gap-2 sm:grid-cols-[1fr_5rem_7rem_auto]">
                <Input aria-label={`Nombre del platillo ${index + 1}`} value={item.name} placeholder="Tacos al pastor" onChange={(event) => patchItem(item.id, { name: event.target.value })} />
                <Input aria-label="Cantidad" inputMode="numeric" value={item.quantity} onChange={(event) => patchItem(item.id, { quantity: event.target.value })} />
                <Input aria-label="Precio de la línea" inputMode="decimal" value={item.line} placeholder="0.00" onChange={(event) => patchItem(item.id, { line: event.target.value })} />
                <Button type="button" variant="ghost" size="icon" aria-label="Quitar platillo" onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}>
                  <Trash2 />
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="rounded-full border px-3 py-2 text-sm font-medium" onClick={() => everyone(item)}>
                  Todos
                </button>
                {people.map((person) => {
                  const on = item.people.includes(person.id);
                  return (
                    <button
                      key={person.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => togglePerson(item, person.id)}
                      className={cn("rounded-full border px-3 py-2 text-sm font-medium", on ? "border-primary bg-primary text-primary-foreground" : "bg-background")}
                    >
                      {person.name.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
              {quantity > 1 && item.people.length > 0 ? (
                <div className="mt-3 grid gap-2">
                  <p className="text-xs text-muted-foreground">Unidades de {quantity}. Si las dejas vacías, se parte el precio en partes iguales.</p>
                  {item.people.map((personId) => (
                    <label key={personId} className="grid grid-cols-[1fr_5rem] items-center gap-2 text-sm">
                      {nameOf(personId)}
                      <Input
                        inputMode="numeric"
                        aria-label={`Unidades de ${nameOf(personId)}`}
                        value={item.units[personId] ?? ""}
                        onChange={(event) => patchItem(item.id, { units: { ...item.units, [personId]: event.target.value } })}
                      />
                    </label>
                  ))}
                </div>
              ) : null}
            </article>
          );
        })}
      </section>

      <section className="grid gap-3 rounded-3xl border bg-card p-4">
        <h2 className="font-semibold">IVA, propina y descuentos</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="IVA u otro impuesto" value={tax} onChange={setTax} />
          <Field label="Propina" value={tip} onChange={setTip} />
          <Field label="Descuento" value={discount} onChange={setDiscount} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setTip(pesos(tipFromPercent(model.itemSumCents, 10)))}>
            Propina 10%
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setTip(pesos(tipFromPercent(model.itemSumCents, 15)))}>
            Propina 15%
          </Button>
        </div>
        <div className="flex gap-2" role="radiogroup" aria-label="Cómo repartir IVA y propina">
          {(["proportional", "even"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={adjustmentMode === mode}
              onClick={() => setAdjustmentMode(mode)}
              className={cn("rounded-full border px-3 py-2 text-sm font-medium", adjustmentMode === mode ? "border-primary bg-primary text-primary-foreground" : "")}
            >
              {mode === "proportional" ? "Según lo que pidió" : "Partes iguales"}
            </button>
          ))}
        </div>
        {model.differenceCents !== 0 ? (
          <p className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100" role="status">
            Los platillos {model.differenceCents > 0 ? "no alcanzan" : "se pasan"} por {formatMXN(Math.abs(model.differenceCents))} respecto al total. Corrige un precio, el IVA o el total.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Los platillos, el IVA, la propina y los descuentos cuadran con el total.</p>
        )}
        {model.unassignedCents > 0 ? (
          <p className="text-sm text-rose-700 dark:text-rose-300">Faltan {formatMXN(model.unassignedCents)} por asignar.</p>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Cómo se parte el total</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Modo de división">
          {modes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={splitMode === mode.id}
              onClick={() => setSplitMode(mode.id)}
              className={cn("rounded-full border px-3 py-2 text-sm font-medium", splitMode === mode.id ? "border-primary bg-primary text-primary-foreground" : "bg-card")}
            >
              {mode.label}
            </button>
          ))}
        </div>
        {splitMode !== "itemized" ? (
          <div className="flex flex-col gap-2">
            {people.map((person) => {
              const on = involved.includes(person.id);
              return (
                <div key={person.id} className="grid grid-cols-[auto_1fr_7rem] items-center gap-2">
                  <input
                    type="checkbox"
                    checked={on}
                    aria-label={`Incluir a ${person.name}`}
                    onChange={(event) =>
                      setInvolved((current) => (event.target.checked ? [...new Set([...current, person.id])] : current.filter((id) => id !== person.id)))
                    }
                  />
                  <span className="text-sm">{person.name}</span>
                  {splitMode === "equal" ? (
                    <span className="text-right text-xs text-muted-foreground">{on ? "parte igual" : ""}</span>
                  ) : (
                    <Input
                      inputMode="decimal"
                      aria-label={`${splitMode} de ${person.name}`}
                      disabled={!on}
                      value={classic[person.id] ?? ""}
                      onChange={(event) => setClassic({ ...classic, [person.id]: event.target.value })}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <label className="text-sm">
            Asignar todo a{" "}
            <select className="ml-1 h-10 rounded-lg border bg-transparent px-2" defaultValue="" onChange={(event) => event.target.value && assignAllTo(event.target.value)}>
              <option value="">elegir</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ul className="flex flex-col gap-2">
          {model.perPerson.map((row) => (
            <li key={row.personId} className="flex items-center justify-between rounded-2xl border bg-card px-4 py-3">
              <span>
                <span className="block font-medium">{nameOf(row.personId)}</span>
                <span className="text-xs text-muted-foreground">
                  platillos {formatMXN(row.itemsCents)}
                  {row.taxCents ? ` · IVA ${formatMXN(row.taxCents)}` : ""}
                  {row.tipCents ? ` · propina ${formatMXN(row.tipCents)}` : ""}
                  {row.discountCents ? ` · desc. ${formatMXN(row.discountCents)}` : ""}
                </span>
              </span>
              <span className="text-lg font-semibold tabular-nums">{formatMXN(row.totalCents)}</span>
            </li>
          ))}
          {model.perPerson.length === 0 ? <li className="text-sm text-muted-foreground">Asigna platillos para ver cuánto le toca a cada quien.</li> : null}
        </ul>
      </section>

      <div className="rounded-2xl border bg-background p-3">
        <Button type="submit" className="h-12 w-full" disabled={pending || blocked}>
          {pending ? "Guardando…" : blocked ? "Corrige el ticket para guardar" : `Guardar ${formatMXN(parsePesos(total) ?? 0)}`}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <Input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
