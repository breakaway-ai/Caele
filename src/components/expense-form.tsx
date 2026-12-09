"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useActionState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Camera,
  Car,
  Check,
  ChevronDown,
  BedDouble,
  Ellipsis,
  House,
  Loader2,
  PartyPopper,
  ReceiptText,
  ScanLine,
  ShoppingBasket,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { CATEGORIES } from "@/lib/domain/categories";
import { formatMXN } from "@/lib/domain/money";
import type { SplitMode } from "@/lib/domain/split";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";
import {
  dateChipLabel,
  equalExact,
  equalPercents,
  equalShares,
  firstName,
  formatMoneyInput,
  initials,
  payerView,
  saveBlocker,
  splitView,
  suggestCategory,
  summaryLine,
} from "./expense-form-model";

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

const MODES: { id: SplitMode; label: string }[] = [
  { id: "equal", label: "Partes iguales" },
  { id: "exact", label: "Montos exactos" },
  { id: "percent", label: "Porcentaje" },
  { id: "shares", label: "Por partes" },
];

const CATEGORY_ICON: Record<string, LucideIcon> = {
  comida: UtensilsCrossed,
  transporte: Car,
  hospedaje: BedDouble,
  super: ShoppingBasket,
  renta: House,
  salidas: PartyPopper,
  otro: Ellipsis,
};

const CATEGORY_SHORT: Record<string, string> = {
  comida: "Comida",
  transporte: "Transporte",
  hospedaje: "Hospedaje",
  super: "Súper",
  renta: "Renta",
  salidas: "Salidas",
  otro: "Otro",
};

const AVATAR_TONES = [
  "bg-primary/15 text-primary",
  "bg-accent text-accent-foreground",
  "bg-secondary text-secondary-foreground",
  "bg-muted text-foreground",
];

/**
 * Field names stay aligned with expenseFromForm:
 * amount, description, category, spentOn, notes, mode, receipt,
 * payerId or payerAmount_<id>, in_<id>, and exact_|percent_|shares_<id>.
 */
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
  const [categoryTouched, setCategoryTouched] = useState(initial.description.trim().length > 0);
  const [spentOn, setSpentOn] = useState(initial.spentOn);
  const [notes, setNotes] = useState(initial.notes);
  const [noteOpen, setNoteOpen] = useState(initial.notes.trim().length > 0);
  const [mode, setMode] = useState<SplitMode>(initial.mode);
  const [involved, setInvolved] = useState<string[]>(initial.involved.length ? initial.involved : people.map((person) => person.id));
  const [multi, setMulti] = useState(initial.payers.length > 1);
  const [payerId, setPayerId] = useState(initial.payers[0]?.id ?? meId);
  const [payerOpen, setPayerOpen] = useState(false);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(
    Object.fromEntries(initial.payers.map((payer) => [payer.id, payer.amount])),
  );
  const [values, setValues] = useState<Record<string, string>>(initial.values);
  const [scan, setScan] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const payerRoot = useRef<HTMLDivElement>(null);
  const payerTrigger = useRef<HTMLButtonElement>(null);
  const dragDepth = useRef(0);
  const payerListId = useId();
  const reasonId = useId();

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!payerOpen) return;
    function onPointer(event: PointerEvent) {
      if (!payerRoot.current?.contains(event.target as Node)) setPayerOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setPayerOpen(false);
      payerTrigger.current?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    payerRoot.current?.querySelector<HTMLElement>("[role=option][aria-selected=true]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [payerOpen]);

  const personIds = people.map((person) => person.id);
  const split = splitView(amount, mode, involved, values);
  const payers = payerView(amount, payerAmounts, personIds);
  const blocker = saveBlocker({
    description,
    amount,
    spentOn,
    mode,
    involved,
    values,
    multi,
    payerAmounts,
    personIds,
  });
  const summary = summaryLine({
    amount,
    meId,
    payerId,
    multi,
    payerAmounts,
    people,
    involvedIds: involved,
    split,
  });
  const payer = people.find((person) => person.id === payerId) ?? people.find((person) => person.id === meId);
  const suggested = !categoryTouched ? suggestCategory(description) : null;

  function onDescription(value: string) {
    setDescription(value);
    if (categoryTouched) return;
    setCategory(suggestCategory(value) ?? initial.category);
  }

  function chooseMode(next: SplitMode) {
    setMode(next);
    setValues((current) => {
      if (next === "exact" && involved.every((id) => !(current[`exact_${id}`] ?? "").trim())) {
        const filled = equalExact(amount, involved);
        return filled ? { ...current, ...filled } : current;
      }
      if (next === "percent" && involved.every((id) => !(current[`percent_${id}`] ?? "").trim())) {
        return { ...current, ...equalPercents(involved) };
      }
      if (next === "shares") {
        const nextValues = { ...current };
        let changed = false;
        for (const id of involved) {
          if (!(nextValues[`shares_${id}`] ?? "").trim()) {
            nextValues[`shares_${id}`] = "1";
            changed = true;
          }
        }
        return changed ? nextValues : current;
      }
      return current;
    });
  }

  function repartir() {
    setValues((current) => {
      if (mode === "exact") {
        const filled = equalExact(amount, involved);
        return filled ? { ...current, ...filled } : current;
      }
      if (mode === "percent") return { ...current, ...equalPercents(involved) };
      if (mode === "shares") return { ...current, ...equalShares(involved) };
      return current;
    });
  }

  function setEveryone(on: boolean) {
    const ids = on ? personIds : [];
    setInvolved(ids);
    if (!on || mode !== "shares") return;
    setValues((current) => {
      const nextValues = { ...current };
      for (const id of ids) {
        if (!(nextValues[`shares_${id}`] ?? "").trim()) nextValues[`shares_${id}`] = "1";
      }
      return nextValues;
    });
  }

  function togglePerson(id: string, on: boolean) {
    setInvolved((current) => (on ? [...new Set([...current, id])] : current.filter((item) => item !== id)));
    if (!on || mode !== "shares") return;
    setValues((current) => ((current[`shares_${id}`] ?? "").trim() ? current : { ...current, [`shares_${id}`]: "1" }));
  }

  function moveRadio(event: React.KeyboardEvent<HTMLButtonElement>, index: number, items: { id: string }[], pick: (id: string) => void) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    const next = items[(index + delta + items.length) % items.length];
    pick(next.id);
    document.getElementById(event.currentTarget.getAttribute("data-radio-group") + "-" + next.id)?.focus();
  }

  async function readTicket(file: File) {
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
      if (json.category) {
        setCategory(json.category);
        setCategoryTouched(true);
      } else if (json.description) {
        const guess = suggestCategory(json.description);
        if (guess) setCategory(guess);
      }
      if (json.spentOn) setSpentOn(json.spentOn);
      if (json.notes) {
        setNotes(json.notes);
        setNoteOpen(true);
      }
      setScan({
        tone: json.error ? "warn" : "ok",
        text: json.error ?? "Leímos el ticket. Revisa el monto antes de guardar.",
      });
    } catch {
      setScan({ tone: "warn", text: "No pudimos leer la foto. Llena el gasto a mano." });
    } finally {
      setScanning(false);
    }
  }

  function assignFile(file: File | undefined) {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      setScan({ tone: "warn", text: "El recibo tiene que ser una imagen." });
      return;
    }
    if (file.size > 4_000_000) {
      setScan({ tone: "warn", text: "La foto pesa más de 4 MB." });
      return;
    }
    const input = fileRef.current;
    if (input && input.files?.[0] !== file) {
      const data = new DataTransfer();
      data.items.add(file);
      input.files = data.files;
    }
    setFileName(file.name);
    setPreviewUrl(URL.createObjectURL(file));
    void readTicket(file);
  }

  function commitMoney(event: React.FocusEvent<HTMLInputElement>, write: (value: string) => void) {
    const next = formatMoneyInput(event.currentTarget.value);
    if (next === null) return;
    write(next);
    event.currentTarget.value = next;
  }

  const amountMissing = split.label === "Escribe el monto.";

  return (
    <form action={formAction} className="flex flex-col gap-5 pb-40 md:pb-28">
      {groupId ? <input type="hidden" name="groupId" value={groupId} /> : null}
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="category" value={category} />
      {state.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <section className="rounded-3xl border bg-card p-4 focus-within:ring-3 focus-within:ring-ring/40">
        <div className="flex items-start justify-between gap-3">
          <Label htmlFor="amount" className="pt-2 text-muted-foreground">
            Monto <span className="sr-only">en pesos mexicanos</span>
          </Label>
          <label className="relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border bg-background px-3 text-sm font-semibold focus-within:ring-3 focus-within:ring-ring/50">
            <CalendarDays className="size-4 text-primary" aria-hidden />
            <span>{dateChipLabel(spentOn)}</span>
            <input
              type="date"
              name="spentOn"
              required
              value={spentOn}
              onChange={(event) => setSpentOn(event.target.value)}
              aria-label="Fecha del gasto"
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="text-3xl font-semibold text-primary" aria-hidden>
            $
          </span>
          <input
            id="amount"
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            autoFocus={initial.amount === ""}
            placeholder="0.00"
            required
            aria-invalid={amount.length > 0 && amountMissing}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            onBlur={(event) => commitMoney(event, setAmount)}
            className="w-full min-w-0 bg-transparent text-5xl font-semibold tracking-tight text-foreground tabular-nums outline-none placeholder:text-muted-foreground/35 sm:text-6xl"
          />
        </div>
        <p className="text-xs font-medium text-muted-foreground">MXN</p>
        <div className="mt-4 border-t pt-3">
          <Label htmlFor="description">¿Qué fue?</Label>
          <input
            id="description"
            name="description"
            required
            maxLength={80}
            autoCapitalize="sentences"
            enterKeyHint="next"
            value={description}
            onChange={(event) => onDescription(event.target.value)}
            placeholder="Tacos, renta, Uber…"
            className="mt-1 w-full bg-transparent text-lg font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
          />
        </div>
      </section>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium" id="categoria-label">
            Categoría
          </p>
          {suggested ? <p className="text-xs font-medium text-primary">Sugerida por la descripción</p> : null}
        </div>
        <div
          role="radiogroup"
          aria-labelledby="categoria-label"
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {CATEGORIES.map((item, index) => {
            const Icon = CATEGORY_ICON[item.id] ?? Ellipsis;
            const on = category === item.id;
            return (
              <button
                key={item.id}
                id={`categoria-${item.id}`}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={item.label}
                data-radio-group="categoria"
                tabIndex={on ? 0 : -1}
                onClick={() => {
                  setCategoryTouched(true);
                  setCategory(item.id);
                }}
                onKeyDown={(event) =>
                  moveRadio(event, index, CATEGORIES.map((categoryItem) => ({ id: categoryItem.id })), (id) => {
                    setCategoryTouched(true);
                    setCategory(id);
                  })
                }
                className={cn(
                  "flex h-[4.25rem] w-[4.7rem] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border px-1 text-[0.7rem] font-semibold leading-tight transition-[background-color,color,border-color,transform] duration-200 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-muted",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {CATEGORY_SHORT[item.id] ?? item.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="self-start text-sm font-semibold text-primary"
          aria-expanded={noteOpen}
          aria-controls="nota-panel"
          onClick={() => setNoteOpen((open) => !open)}
        >
          {noteOpen ? "Ocultar nota" : notes.trim() ? "Editar nota" : "Agregar nota"}
        </button>
        {noteOpen ? (
          <div id="nota-panel" className="flex flex-col gap-2">
            <Label htmlFor="notes">Nota (opcional)</Label>
            <Textarea
              id="notes"
              name="notes"
              maxLength={400}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Algo que el grupo deba saber"
            />
          </div>
        ) : (
          <input type="hidden" name="notes" value={notes} />
        )}
      </div>

      <section
        className={cn("rounded-3xl border bg-card p-4", dragging && "border-primary ring-3 ring-primary/30")}
        onDragEnter={(event) => {
          event.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          event.preventDefault();
          dragDepth.current -= 1;
          if (dragDepth.current <= 0) {
            dragDepth.current = 0;
            setDragging(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          assignFile(event.dataTransfer.files?.[0]);
        }}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
            <Camera className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold">Escanear ticket</h2>
            <p className="text-sm text-muted-foreground">
              {groupId ? "Llena el total con una foto, o parte cada platillo." : "Una foto puede llenar el monto y la descripción."}
            </p>
          </div>
        </div>
        <div className={cn("mt-4 grid gap-2", groupId && "sm:grid-cols-2")}>
          <label
            htmlFor="receipt"
            className="flex cursor-pointer flex-col items-start gap-1 rounded-2xl border border-dashed border-primary/50 bg-primary/5 px-4 py-3 text-left transition-colors duration-200 hover:bg-primary/10"
          >
            <span className="flex items-center gap-2 font-semibold">
              <ScanLine className="size-4 text-primary" aria-hidden />
              Llenar el total
            </span>
            <span className="text-xs text-muted-foreground">Tomar foto o soltar el ticket. Proponemos monto y descripción.</span>
          </label>
          {groupId ? (
            <Link
              href={`/app/g/${groupId}/ticket`}
              className="flex flex-col items-start gap-1 rounded-2xl border bg-background px-4 py-3 hover:bg-muted"
            >
              <span className="flex items-center gap-2 font-semibold">
                <ReceiptText className="size-4 text-primary" aria-hidden />
                Partir por platillo
              </span>
              <span className="text-xs text-muted-foreground">Cada línea del ticket con quien lo pidió.</span>
            </Link>
          ) : null}
        </div>
        <input
          ref={fileRef}
          id="receipt"
          name="receipt"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => assignFile(event.target.files?.[0])}
        />
        {previewUrl ? (
          // Blob preview of the photo the user just picked. next/image cannot optimize it.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="Vista previa del ticket" className="mt-3 max-h-48 w-full rounded-2xl bg-background object-contain" />
        ) : null}
        {fileName ? <p className="mt-2 truncate text-xs text-muted-foreground">{fileName}</p> : null}
        {scanning ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Leyendo el ticket…
          </p>
        ) : null}
        {scan ? (
          <p className={cn("mt-2 text-sm", scan.tone === "warn" ? "text-destructive" : "text-foreground")} role="status">
            {scan.text}
          </p>
        ) : null}
        {dragging ? <p className="mt-2 text-sm font-medium text-primary">Suelta la foto aquí</p> : null}
        {receiptHref ? (
          <a className="mt-2 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline" href={receiptHref}>
            Ver recibo guardado
          </a>
        ) : null}
      </section>

      <section className="rounded-3xl border bg-card p-4">
        <h2 className="text-base font-semibold">¿Quién pagó?</h2>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-lg">
          <span>{!multi && payerId === meId ? "Pagaste" : "Pagó"}</span>
          {multi ? (
            <span className="font-semibold">varias personas</span>
          ) : (
            <div className="relative" ref={payerRoot}>
              <button
                ref={payerTrigger}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={payerOpen}
                aria-controls={payerListId}
                onClick={() => setPayerOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setPayerOpen(true);
                  }
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full border bg-background py-1 pr-2.5 pl-1 font-semibold transition-[background-color,transform] duration-200 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
              >
                {payer ? <PersonAvatar name={payer.name} id={payer.id} /> : null}
                <span>{payerId === meId ? "tú" : payer ? firstName(payer.name) : "alguien"}</span>
                <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
              </button>
              {payerOpen ? (
                <ul id={payerListId} role="listbox" aria-label="Quién pagó" className="absolute left-0 z-40 mt-2 w-64 rounded-2xl border bg-popover p-1 shadow-lg">
                  {people.map((person) => {
                    const selected = person.id === payerId;
                    return (
                      <li key={person.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={selected}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                            selected && "bg-muted",
                          )}
                          onClick={() => {
                            setPayerId(person.id);
                            setPayerOpen(false);
                            payerTrigger.current?.focus();
                          }}
                          onKeyDown={(event) => {
                            const buttons = [...(payerRoot.current?.querySelectorAll<HTMLButtonElement>("[role=option]") ?? [])];
                            const index = buttons.indexOf(event.currentTarget);
                            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                              event.preventDefault();
                              const next = buttons[(index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length];
                              next?.focus();
                            }
                          }}
                        >
                          <PersonAvatar name={person.name} id={person.id} />
                          <span className="font-medium">{person.id === meId ? `${person.name} (tú)` : person.name}</span>
                          {selected ? <Check className="ml-auto size-4 text-primary" aria-hidden /> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              <input type="hidden" name="payerId" value={payerId} />
            </div>
          )}
        </div>
        <button
          type="button"
          aria-pressed={multi}
          onClick={() => {
            if (!multi) {
              const formatted = formatMoneyInput(amount);
              setPayerAmounts((current) => {
                const hasAny = personIds.some((id) => (current[id] ?? "").trim());
                if (hasAny || !formatted) return current;
                return { ...current, [payerId]: formatted };
              });
            }
            setMulti((on) => !on);
          }}
          className="mt-3 text-sm font-semibold text-primary"
        >
          {multi ? "Una sola persona" : "Varias personas"}
        </button>
        {multi ? (
          <div className="mt-3 flex flex-col gap-2">
            {people.map((person) => (
              <label key={person.id} className="grid grid-cols-[auto_1fr_7.5rem] items-center gap-2 text-sm">
                <PersonAvatar name={person.name} id={person.id} />
                <span className="truncate font-medium">{person.id === meId ? `${firstName(person.name)} (tú)` : person.name}</span>
                <Input
                  name={`payerAmount_${person.id}`}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  aria-label={`Monto que pagó ${person.name}`}
                  value={payerAmounts[person.id] ?? ""}
                  onChange={(event) => setPayerAmounts({ ...payerAmounts, [person.id]: event.target.value })}
                  onBlur={(event) => commitMoney(event, (next) => setPayerAmounts((current) => ({ ...current, [person.id]: next })))}
                  className="h-11 text-right tabular-nums"
                />
              </label>
            ))}
            <p role="status" className={cn("text-sm font-semibold", payers.balanced ? "text-primary" : amountMissing ? "text-muted-foreground" : "text-destructive")}>
              {payers.label}
            </p>
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">¿Cómo se parte?</h2>
        <div role="radiogroup" aria-label="Cómo se parte" className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1 sm:grid-cols-4">
          {MODES.map((item, index) => {
            const on = mode === item.id;
            return (
              <button
                key={item.id}
                id={`modo-${item.id}`}
                type="button"
                role="radio"
                aria-checked={on}
                data-radio-group="modo"
                tabIndex={on ? 0 : -1}
                onClick={() => chooseMode(item.id)}
                onKeyDown={(event) => moveRadio(event, index, MODES, (id) => chooseMode(id as SplitMode))}
                className={cn(
                  "min-h-11 rounded-xl px-2 py-2 text-sm font-semibold transition-[background-color,color,transform] duration-200 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
                  on ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-background/80",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium" id="quienes-label">
            ¿Entre quiénes?
          </p>
          <div className="flex flex-wrap items-center gap-1">
            {mode !== "equal" ? (
              <button type="button" onClick={repartir} className="mr-1 rounded-full px-3 py-1.5 text-xs font-semibold text-primary">
                Repartir igual
              </button>
            ) : null}
            <button
              type="button"
              aria-pressed={involved.length === people.length}
              onClick={() => setEveryone(true)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-200 ease-out active:scale-[0.98]",
                involved.length === people.length ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              Todos
            </button>
            <button
              type="button"
              aria-pressed={involved.length === 0}
              onClick={() => setEveryone(false)}
              className={cn("rounded-full px-3 py-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-200 ease-out active:scale-[0.98]", involved.length === 0 ? "bg-primary text-primary-foreground" : "bg-muted")}
            >
              Nadie
            </button>
          </div>
        </div>
        <ul aria-labelledby="quienes-label" className="flex flex-col gap-2">
          {people.map((person) => {
            const on = involved.includes(person.id);
            const row = split.rows.find((item) => item.memberId === person.id);
            const preview = !on ? "Fuera" : row?.amountCents == null ? "—" : formatMXN(row.amountCents);
            return (
              <li key={person.id} className={cn("flex items-center gap-2 rounded-2xl border bg-card px-3 py-2.5", !on && "opacity-60")}>
                <PersonAvatar name={person.name} id={person.id} />
                <label htmlFor={`in_${person.id}`} className="min-w-0 flex-1 cursor-pointer">
                  <span className="block truncate text-sm font-semibold">
                    {person.name}
                    {person.id === meId ? " · tú" : ""}
                  </span>
                  <span className="block text-sm tabular-nums text-muted-foreground">{preview}</span>
                </label>
                {on && mode !== "equal" ? (
                  <SplitValue
                    mode={mode}
                    person={person}
                    value={values[`${mode}_${person.id}`] ?? ""}
                    onChange={(next) => setValues({ ...values, [`${mode}_${person.id}`]: next })}
                    onBlur={(event) => {
                      if (mode === "exact") {
                        commitMoney(event, (next) => setValues((current) => ({ ...current, [`exact_${person.id}`]: next })));
                        return;
                      }
                      if (mode !== "percent") return;
                      const raw = event.currentTarget.value.trim().replace(",", ".");
                      if (!raw) return;
                      const number = Number(raw);
                      if (!Number.isFinite(number)) return;
                      const next = number.toFixed(2);
                      setValues((current) => ({ ...current, [`percent_${person.id}`]: next }));
                      event.currentTarget.value = next;
                    }}
                  />
                ) : null}
                <label className="relative shrink-0 cursor-pointer">
                  <input
                    id={`in_${person.id}`}
                    name={`in_${person.id}`}
                    type="checkbox"
                    value="on"
                    checked={on}
                    aria-label={`Incluir a ${person.name}, ${preview}`}
                    onChange={(event) => togglePerson(person.id, event.target.checked)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className="relative block h-7 w-12 rounded-full bg-input transition-colors duration-200 peer-checked:bg-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-checked:[&>span]:translate-x-5"
                  >
                    <span className="absolute top-0.5 left-0.5 size-6 rounded-full bg-background shadow-sm ring-1 ring-border transition-transform duration-200 ease-out" />
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <p
          role="status"
          className={cn("text-sm font-semibold", split.balanced ? "text-primary" : amountMissing ? "text-muted-foreground" : "text-destructive")}
        >
          {amountMissing ? "Escribe el monto para ver cuánto le toca a cada quien." : split.label}
        </p>
      </section>

      <div className="fixed inset-x-0 bottom-[4.5rem] z-30 border-t bg-background/95 shadow-sm backdrop-blur-md md:bottom-0 md:left-[15.5rem]">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 md:px-8">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{summary}</p>
            <p id={reasonId} className={cn("text-xs font-medium", blocker ? "text-destructive" : "text-primary")}>
              {pending ? "Guardando…" : (blocker ?? "Listo para guardar")}
            </p>
          </div>
          <Button type="submit" className="h-11 w-full px-4 sm:w-auto" disabled={blocker !== null || pending} aria-describedby={reasonId}>
            {pending ? "Guardando…" : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

function PersonAvatar({ name, id }: { name: string; id: string }) {
  let hash = 0;
  for (let index = 0; index < id.length; index++) hash = (hash + id.charCodeAt(index) * (index + 1)) % AVATAR_TONES.length;
  return (
    <span
      aria-hidden
      className={cn("grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold", AVATAR_TONES[hash])}
    >
      {initials(name)}
    </span>
  );
}

function SplitValue({
  mode,
  person,
  value,
  onChange,
  onBlur,
}: {
  mode: Exclude<SplitMode, "equal">;
  person: ExpensePerson;
  value: string;
  onChange: (value: string) => void;
  onBlur: (event: React.FocusEvent<HTMLInputElement>) => void;
}) {
  const label =
    mode === "percent" ? `Porcentaje de ${person.name}` : mode === "shares" ? `Partes de ${person.name}` : `Monto de ${person.name}`;
  return (
    <div className="relative">
      {mode === "exact" ? (
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">$</span>
      ) : null}
      <Input
        name={`${mode}_${person.id}`}
        inputMode={mode === "shares" ? "numeric" : "decimal"}
        autoComplete="off"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        placeholder={mode === "shares" ? "0" : "0.00"}
        className={cn("h-11 w-[5.75rem] text-right tabular-nums", mode === "exact" && "pl-6", mode === "percent" && "pr-7")}
      />
      {mode === "percent" ? (
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm text-muted-foreground">%</span>
      ) : null}
    </div>
  );
}
