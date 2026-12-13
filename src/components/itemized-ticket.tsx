"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useActionState } from "react";
import { Camera, Plus, Trash2 } from "lucide-react";
import { saveTicketAction } from "@/server/ticket-action";
import { SAMPLE_TICKET } from "@/lib/domain/sample-ticket";
import {
  classifyIva,
  prepareAssignments,
  settleItemized,
  ticketBanner,
  tipChoiceFor,
  tipFromPercent,
  type ItemAssignment,
  type ItemLine,
} from "@/lib/domain/itemized";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import type { SplitMode } from "@/lib/domain/split";
import { CATEGORIES } from "@/lib/domain/categories";
import { todayMX } from "@/lib/domain/time";
import { firstName } from "@/components/expense-form-model";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";

type PersonOpt = { id: string; name: string };
type ItemDraft = {
  id: string;
  name: string;
  quantity: string;
  line: string;
  people: string[];
  units: Record<string, string>;
  unitsOn: boolean;
};

type TipChoice = "none" | "10" | "15" | "other";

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
  return { id: crypto.randomUUID(), name: "", quantity: "1", line: "", people: [], units: {}, unitsOn: false };
}

function draftLines(items: ItemDraft[]): ItemLine[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name.trim() || "Platillo",
    quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
    lineCents: parsePesos(item.line) ?? 0,
  }));
}

/** Empty unit boxes mean an equal split. A partial fill stays invalid until every person has a number. */
function draftAssignments(items: ItemDraft[]): ItemAssignment[] {
  return items.flatMap((item) => {
    const filled = item.unitsOn && item.people.some((id) => (item.units[id] ?? "").trim() !== "");
    if (!filled) return item.people.map((personId) => ({ itemId: item.id, personId, units: null }));
    return item.people.map((personId) => {
      const raw = (item.units[personId] ?? "").trim();
      if (!raw) return { itemId: item.id, personId, units: null };
      const units = Number(raw);
      return { itemId: item.id, personId, units: Number.isInteger(units) ? units : -1 };
    });
  });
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
  const [state, formAction] = useActionState(action, { error: "" });
  const saveRef = useRef<HTMLDivElement>(null);
  const [merchant, setMerchant] = useState("");
  const [spentOn, setSpentOn] = useState(todayMX());
  const [category, setCategory] = useState("comida");
  const [notes, setNotes] = useState("");
  const [ticketTotal, setTicketTotal] = useState("");
  const [tipChoice, setTipChoice] = useState<TipChoice>("none");
  const [tipOther, setTipOther] = useState("");
  const [ivaCents, setIvaCents] = useState(0);
  const [includedCents, setIncludedCents] = useState(0);
  const [applyIva, setApplyIva] = useState(false);
  const [discount, setDiscount] = useState("");
  const [serviceCharge, setServiceCharge] = useState("");
  const [shipping, setShipping] = useState("");
  const [evenTip, setEvenTip] = useState(false);
  const [splitMode, setSplitMode] = useState<"itemized" | SplitMode>("itemized");
  const [payerId, setPayerId] = useState(meId);
  const [items, setItems] = useState<ItemDraft[]>([blankItem()]);
  const [involved, setInvolved] = useState<string[]>(people.map((person) => person.id));
  const [classic, setClassic] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(aiEnabled ? null : "Sin lectura automática. Puedes capturar los platillos a mano.");
  const [scanning, setScanning] = useState(false);
  const [assignKey, setAssignKey] = useState(0);

  const model = useMemo(() => {
    const lines = draftLines(items);
    const priced = lines.filter((item) => item.lineCents > 0);
    const assignments = draftAssignments(items);
    const prepared = prepareAssignments(lines, assignments);
    const itemSumCents = priced.reduce((acc, item) => acc + item.lineCents, 0);
    const tipCents =
      tipChoice === "10"
        ? tipFromPercent(itemSumCents, 10)
        : tipChoice === "15"
          ? tipFromPercent(itemSumCents, 15)
          : tipChoice === "other"
            ? tipOther.trim().endsWith("%")
              ? tipFromPercent(itemSumCents, Number(tipOther.trim().slice(0, -1).replace(",", ".")))
              : (parsePesos(tipOther) ?? 0)
            : 0;
    const taxCents = applyIva ? ivaCents : 0;
    const extraCents = (parsePesos(serviceCharge) ?? 0) + (parsePesos(shipping) ?? 0);
    const discountCents = parsePesos(discount) ?? 0;
    const computed = Math.max(0, itemSumCents + taxCents + tipCents + extraCents - discountCents);
    const settled = settleItemized({
      items: priced,
      assignments: prepared.ok ? prepared.assignments : assignments,
      taxCents,
      tipCents,
      discountCents,
      extraCents,
      totalCents: computed,
      mode: evenTip ? "even" : "proportional",
    });
    return {
      ...settled,
      tipCents,
      taxCents,
      extraCents,
      discountCents,
      computed,
      scanned: parsePesos(ticketTotal),
      unitError: prepared.ok ? "" : prepared.error,
      assignments: prepared.ok ? prepared.assignments : assignments,
    };
  }, [items, tipChoice, tipOther, applyIva, ivaCents, discount, serviceCharge, shipping, ticketTotal, evenTip]);

  const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? "Alguien";
  const banner = ticketBanner({
    unassignedCents: splitMode === "itemized" ? model.unassignedCents : 0,
    computedCents: model.computed,
    scannedCents: model.scanned,
    negative: model.perPerson.some((row) => row.totalCents < 0),
  });
  const saveError = state.error || model.unitError;
  const blocked = splitMode === "itemized" && (Boolean(model.unitError) || model.unassignedCents !== 0 || model.computed <= 0 || model.perPerson.some((row) => row.totalCents < 0));

  useEffect(() => {
    if (!saveError) return;
    saveRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [saveError]);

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
    patchItem(item.id, { people: people.map((person) => person.id), units: {}, unitsOn: false });
  }

  function assignAllTo(personId: string) {
    setItems((current) => current.map((item) => ({ ...item, people: [personId], units: {}, unitsOn: false })));
    setAssignKey((current) => current + 1);
  }

  function applyMoney(input: { itemSum: number; tax: number; tip: number; discount: number; total: number }) {
    const reading = classifyIva({
      itemSumCents: input.itemSum,
      taxCents: input.tax,
      tipCents: input.tip,
      discountCents: input.discount,
      totalCents: input.total,
    });
    setIvaCents(reading.exclusiveCents);
    setIncludedCents(reading.includedCents);
    setApplyIva(reading.exclusiveCents > 0);
    const choice = tipChoiceFor(input.itemSum, input.tip);
    setTipChoice(choice);
    setTipOther(choice === "other" ? pesos(input.tip) : "");
    setDiscount(input.discount > 0 ? pesos(input.discount) : "");
    setTicketTotal(input.total > 0 ? pesos(input.total) : "");
  }

  function loadSample() {
    setMerchant(SAMPLE_TICKET.merchant);
    setSpentOn(SAMPLE_TICKET.spentOn);
    setCategory(SAMPLE_TICKET.category);
    applyMoney({
      itemSum: SAMPLE_TICKET.items.reduce((acc, item) => acc + item.lineCents, 0),
      tax: SAMPLE_TICKET.taxCents,
      tip: SAMPLE_TICKET.tipCents,
      discount: SAMPLE_TICKET.discountCents,
      total: SAMPLE_TICKET.totalCents,
    });
    setItems(
      SAMPLE_TICKET.items.map((item) => ({
        id: crypto.randomUUID(),
        name: item.name,
        quantity: String(item.quantity),
        line: pesos(item.lineCents),
        people: [],
        units: {},
        unitsOn: false,
      })),
    );
    setScanNote("Ticket de ejemplo listo. Asigna cada platillo.");
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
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
      const lines = json.items ?? [];
      const itemSum = lines.reduce((acc, item) => acc + (parsePesos(item.line) ?? 0), 0);
      applyMoney({
        itemSum,
        tax: parsePesos(json.tax ?? "") ?? 0,
        tip: parsePesos(json.tip ?? "") ?? 0,
        discount: parsePesos(json.discount ?? "") ?? 0,
        total: parsePesos(json.total ?? "") ?? 0,
      });
      if (lines.length > 0) {
        setItems(
          lines.map((item) => ({
            id: crypto.randomUUID(),
            name: item.name,
            quantity: String(item.quantity),
            line: item.line,
            people: [],
            units: {},
            unitsOn: false,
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
    total: pesos(model.computed),
    tax: model.taxCents ? pesos(model.taxCents) : "",
    tip: model.tipCents ? pesos(model.tipCents) : "",
    discount,
    service: serviceCharge,
    shipping,
    adjustmentMode: evenTip ? "even" : "proportional",
    splitMode,
    payerId,
    items: items.map((item) => ({ id: item.id, name: item.name, quantity: Number(item.quantity) || 1, line: item.line })),
    assignments: model.assignments,
    involved,
    exact: splitMode === "exact" ? classic : {},
    percent: splitMode === "percent" ? classic : {},
    shares: splitMode === "shares" ? classic : {},
  };

  return (
    <form action={formAction} className="flex flex-col gap-6 pb-36">
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />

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
            <img src={preview} alt="Vista previa del ticket" className="max-h-72 w-full rounded-2xl bg-white object-contain" />
          ) : null}
          <label
            htmlFor="receipt"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed bg-background px-4 py-8 text-center text-sm font-medium hover:bg-muted"
          >
            <Camera className="size-5" />
            {scanning ? "Leyendo el ticket…" : fileName ? fileName : "Elegir foto del ticket"}
            <span className="text-xs font-normal text-muted-foreground">JPG o PNG</span>
          </label>
          <Input id="receipt" name="receipt" type="file" accept="image/*" capture="environment" className="sr-only" onChange={(event) => void onFile(event.target.files?.[0])} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={loadSample}>
              <Camera /> Ticket de ejemplo
            </Button>
          </div>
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
          <Input id="spentOn" type="date" className="h-11 scheme-light dark:scheme-dark" value={spentOn} onChange={(event) => setSpentOn(event.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="category">Categoría</Label>
          <SelectField id="category" label="Categoría" value={category} onValueChange={setCategory} options={CATEGORIES.map((item) => ({ value: item.id, label: item.label }))} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="payer">¿Quién pagó el ticket?</Label>
          <SelectField id="payer" label="Quién pagó" value={payerId} onValueChange={setPayerId} options={people.map((person) => ({ value: person.id, label: person.name }))} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ticketTotal">Total impreso en el ticket</Label>
          <Input id="ticketTotal" inputMode="decimal" value={ticketTotal} onChange={(event) => setTicketTotal(event.target.value)} />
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
          const lineCents = parsePesos(item.line);
          const unit = lineCents && quantity > 1 ? formatMXN(Math.round(lineCents / quantity)) : null;
          return (
            <article key={item.id} className="rounded-3xl border bg-card p-4">
              <div className="grid gap-2 sm:grid-cols-[1fr_5rem_8.5rem_auto]">
                <div className="flex flex-col gap-1">
                  <Label className="text-xs text-muted-foreground">Platillo</Label>
                  <Input aria-label={`Nombre del platillo ${index + 1}`} value={item.name} placeholder="Tacos al pastor" onChange={(event) => patchItem(item.id, { name: event.target.value })} />
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-xs text-muted-foreground">Cant.</Label>
                  <Input aria-label="Cantidad" inputMode="numeric" value={item.quantity} onChange={(event) => patchItem(item.id, { quantity: event.target.value })} />
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-xs text-muted-foreground">Total de la línea</Label>
                  <Input aria-label="Total de la línea" inputMode="decimal" value={item.line} placeholder="0.00" onChange={(event) => patchItem(item.id, { line: event.target.value })} />
                  {unit ? <p className="text-xs text-muted-foreground">c/u {unit}</p> : null}
                </div>
                <Button type="button" variant="ghost" size="icon" className="sm:mt-5" aria-label="Quitar platillo" onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}>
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
                      {person.id === meId ? "tú" : firstName(person.name)}
                    </button>
                  );
                })}
              </div>
              {item.people.length > 1 ? <p className="mt-2 text-xs text-muted-foreground">Se parte el precio en partes iguales.</p> : null}
              {quantity > 1 && item.people.length > 1 ? (
                <div className="mt-3">
                  <label className="flex items-center justify-between gap-3 text-sm">
                    <span>Definir unidades</span>
                    <Switch checked={item.unitsOn} onCheckedChange={(on) => patchItem(item.id, { unitsOn: on, units: on ? item.units : {} })} aria-label="Definir unidades" />
                  </label>
                  {item.unitsOn ? (
                    <div className="mt-3 grid gap-2">
                      <p className="text-xs text-muted-foreground">Enteros mayores a cero. La suma no puede pasar de {quantity}.</p>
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
                </div>
              ) : null}
            </article>
          );
        })}
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border bg-card p-4">
        <div>
          <h2 className="font-semibold">Propina</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {evenTip ? "La propina se parte en partes iguales." : "Proporcional a lo que pidió cada quien."}
          </p>
        </div>
        {applyIva && ivaCents > 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary px-3 py-2 text-sm text-secondary-foreground">
            <span>IVA aparte: se suma {formatMXN(ivaCents)}</span>
            <Switch checked={applyIva} onCheckedChange={setApplyIva} aria-label="Sumar el IVA aparte" />
          </div>
        ) : includedCents > 0 ? (
          <p className="rounded-2xl bg-secondary px-3 py-2 text-sm text-secondary-foreground">El IVA ya viene incluido en los precios.</p>
        ) : null}
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Propina">
          {(
            [
              ["none", "Sin propina"],
              ["10", "10%"],
              ["15", "15%"],
              ["other", "Otro"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={tipChoice === id}
              onClick={() => setTipChoice(id)}
              className={cn(
                "rounded-full border px-1.5 py-2 text-center text-[13px] font-medium whitespace-nowrap transition-colors",
                tipChoice === id ? "border-primary bg-primary text-primary-foreground" : "bg-background",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {tipChoice === "other" ? (
          <Input inputMode="decimal" aria-label="Propina en pesos o porcentaje" placeholder="35.00 o 12%" value={tipOther} onChange={(event) => setTipOther(event.target.value)} />
        ) : null}
        <p className="text-sm font-medium tabular-nums">Propina {formatMXN(model.tipCents)}</p>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Partir propina en partes iguales</span>
          <Switch checked={evenTip} onCheckedChange={setEvenTip} aria-label="Partir propina en partes iguales" />
        </label>
        <details className="group rounded-2xl border px-3 py-2">
          <summary className="cursor-pointer list-none text-sm font-medium [&::-webkit-details-marker]:hidden">Más ajustes</summary>
          <div className="mt-3 grid gap-3">
            <Field label="Descuento" value={discount} onChange={setDiscount} />
            <Field label="Servicio" value={serviceCharge} onChange={setServiceCharge} />
            <Field label="Envío" value={shipping} onChange={setShipping} />
          </div>
        </details>
        <p className="text-sm" role="status">
          {reconciliation(model.itemSumCents, model.taxCents, model.tipCents, model.extraCents, model.discountCents, model.computed)}
        </p>
        <p
          className={cn(
            "text-sm",
            banner.tone === "ok" && "text-primary",
            banner.tone === "info" && "text-muted-foreground",
            banner.tone === "bad" && "font-medium text-destructive",
          )}
          role="status"
        >
          {banner.text}
        </p>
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
        <SelectField
          key={assignKey}
          label="Asignar todo a"
          value={null}
          placeholder="Asignar todo a…"
          onValueChange={assignAllTo}
          options={people.map((person) => ({ value: person.id, label: person.name }))}
        />
        <ul className="flex flex-col gap-2">
          {model.perPerson.map((row) => (
            <li key={row.personId} className="rounded-2xl border bg-card px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{nameOf(row.personId)}</span>
                <span className="text-lg font-semibold tabular-nums">{formatMXN(row.totalCents)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{personLine(row)}</p>
            </li>
          ))}
          {model.perPerson.length === 0 ? <li className="text-sm text-muted-foreground">Asigna platillos para ver cuánto le toca a cada quien.</li> : null}
        </ul>
      </section>

      <div ref={saveRef} className="fixed inset-x-0 bottom-[4.6rem] z-30 border-t bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 md:left-[15.5rem]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2">
          {saveError ? (
            <p tabIndex={-1} className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
              {saveError}
            </p>
          ) : null}
          <PendingButton className="h-12 w-full" disabled={blocked} idle={blocked ? "Asigna los platillos para guardar" : `Guardar ${formatMXN(model.computed)}`} busy="Guardando…" />
        </div>
      </div>
    </form>
  );
}

function reconciliation(items: number, tax: number, tip: number, extra: number, discount: number, total: number) {
  const plus = [`Suma de platillos ${formatMXN(items)}`];
  if (tax) plus.push(`IVA ${formatMXN(tax)}`);
  if (extra) plus.push(`otros ${formatMXN(extra)}`);
  plus.push(`propina ${formatMXN(tip)}`);
  const minus = discount ? ` − descuento ${formatMXN(discount)}` : "";
  return `${plus.join(" + ")}${minus} = Total ${formatMXN(total)}`;
}

function personLine(row: { itemsCents: number; tipCents: number; taxCents: number; extraCents: number; discountCents: number }) {
  let text = `Platillos ${formatMXN(row.itemsCents)}`;
  if (row.tipCents) text += `, más ${formatMXN(row.tipCents)} de propina`;
  if (row.taxCents) text += `, más ${formatMXN(row.taxCents)} de IVA`;
  if (row.extraCents) text += `, más ${formatMXN(row.extraCents)} de otros cargos`;
  if (row.discountCents) text += `, menos ${formatMXN(row.discountCents)} de descuento`;
  return text;
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
