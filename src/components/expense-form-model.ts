import { type CategoryId } from "@/lib/domain/categories";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import { computeShares, SplitError, type SplitMode, type SplitPart } from "@/lib/domain/split";
import { formatDay, todayMX } from "@/lib/domain/time";

/** parsePesos, but a trailing decimal point still counts ("2999." while typing). */
export function readMoney(raw: string): number | null {
  return parsePesos(raw.trim().replace(/\.$/, ""));
}

/** "2999." or "2999" → "2999.00". Null when it is not money. */
export function formatMoneyInput(raw: string): string | null {
  const cents = readMoney(raw);
  return cents === null ? null : (cents / 100).toFixed(2);
}

const HINTS: { id: CategoryId; words: string[] }[] = [
  { id: "transporte", words: ["uber", "didi", "taxi", "metro", "camion", "gasolina", "vuelo", "avion", "caseta", "estacionamiento", "transporte"] },
  { id: "hospedaje", words: ["hotel", "airbnb", "hostal", "hospedaje", "cabana", "posada"] },
  { id: "super", words: ["super", "soriana", "walmart", "chedraui", "aurrera", "costco", "despensa", "abarrotes"] },
  { id: "renta", words: ["renta", "cfe", "telmex", "izzi", "predial", "internet", "servicio"] },
  { id: "salidas", words: ["antro", "cantina", "cine", "concierto", "fiesta", "palomitas", "cover", "bar"] },
  { id: "comida", words: ["taco", "tacos", "pastor", "quesadilla", "pizza", "sushi", "hamburguesa", "torta", "pozole", "birria", "mariscos", "desayuno", "almuerzo", "cena", "restaurante", "fonda", "cafe", "comida"] },
];

function fold(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/** Category guessed from a short description. Null when nothing matches. */
export function suggestCategory(description: string): CategoryId | null {
  const text = fold(description);
  const tokens = text.split(/[^a-z0-9]+/).filter(Boolean);
  for (const hint of HINTS) {
    const hit = hint.words.some((word) => {
      const folded = fold(word);
      return tokens.some((token) => token === folded || (folded.length >= 5 && token.startsWith(folded)));
    });
    if (hit) return hint.id;
  }
  return null;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function shiftISO(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dateChipLabel(iso: string, today = todayMX()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "Fecha";
  if (iso === today) return "Hoy";
  if (iso === shiftISO(today, -1)) return "Ayer";
  return formatDay(iso);
}

/** "$2,999.00" → "$2,999". Keeps centavos when they are not zero. */
export function compactMXN(cents: number): string {
  return formatMXN(cents).replace(/\.00$/, "");
}

export type SplitRow = { memberId: string; amountCents: number | null };

export type SplitView = {
  rows: SplitRow[];
  balanced: boolean;
  label: string;
};

function moneyGap(gapCents: number): string {
  if (gapCents === 0) return "Cuadra ✓";
  if (gapCents > 0) return `Faltan ${formatMXN(gapCents)}`;
  return `Te pasas por ${formatMXN(-gapCents)}`;
}

function percentGap(gapBps: number): string {
  const abs = Math.abs(gapBps) / 100;
  const shown = Number.isInteger(abs) ? String(abs) : abs.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return gapBps > 0 ? `Faltan ${shown}%` : `Te pasas por ${shown}%`;
}

function failed(involved: string[], label: string): SplitView {
  return { rows: involved.map((memberId) => ({ memberId, amountCents: null })), balanced: false, label };
}

export function splitView(amountRaw: string, mode: SplitMode, involved: string[], values: Record<string, string>): SplitView {
  const cents = readMoney(amountRaw);
  if (cents === null || cents <= 0) return failed(involved, "Escribe el monto.");
  if (involved.length === 0) return failed(involved, "Elige al menos a una persona.");

  if (mode === "equal") {
    try {
      const rows = computeShares(cents, "equal", involved.map((memberId) => ({ memberId })));
      return {
        rows: rows.map((row) => ({ memberId: row.memberId, amountCents: row.amountCents })),
        balanced: true,
        label: "Cuadra ✓",
      };
    } catch (error) {
      return failed(involved, error instanceof SplitError ? error.message : "Revisa la división.");
    }
  }

  if (mode === "exact") {
    const parts: SplitPart[] = [];
    for (const memberId of involved) {
      const raw = (values[`exact_${memberId}`] ?? "").trim();
      const parsed = raw === "" ? 0 : readMoney(raw);
      if (parsed === null) return failed(involved, "Revisa los montos.");
      parts.push({ memberId, exactCents: parsed });
    }
    const sum = parts.reduce((acc, part) => acc + (part.exactCents ?? 0), 0);
    const gap = cents - sum;
    if (gap !== 0) {
      return {
        rows: parts.map((part) => ({ memberId: part.memberId, amountCents: part.exactCents ?? 0 })),
        balanced: false,
        label: moneyGap(gap),
      };
    }
    try {
      const rows = computeShares(cents, "exact", parts);
      return {
        rows: rows.map((row) => ({ memberId: row.memberId, amountCents: row.amountCents })),
        balanced: true,
        label: "Cuadra ✓",
      };
    } catch (error) {
      return {
        rows: parts.map((part) => ({ memberId: part.memberId, amountCents: part.exactCents ?? null })),
        balanced: false,
        label: error instanceof SplitError ? error.message : "Revisa la división.",
      };
    }
  }

  if (mode === "percent") {
    const parts: SplitPart[] = [];
    let sumBps = 0;
    for (const memberId of involved) {
      const raw = (values[`percent_${memberId}`] ?? "").trim().replace(",", ".");
      if (raw === "") {
        parts.push({ memberId, percent: 0 });
        continue;
      }
      const percent = Number(raw);
      if (!Number.isFinite(percent) || percent < 0) return failed(involved, "Revisa los porcentajes.");
      const points = Math.round(percent * 100);
      if (Math.abs(points / 100 - percent) > 0.001) return failed(involved, "Los porcentajes aceptan hasta dos decimales.");
      sumBps += points;
      parts.push({ memberId, percent });
    }
    if (sumBps !== 10_000) {
      return {
        rows: parts.map((part) => ({ memberId: part.memberId, amountCents: null })),
        balanced: false,
        label: percentGap(10_000 - sumBps),
      };
    }
    try {
      const rows = computeShares(cents, "percent", parts);
      return {
        rows: rows.map((row) => ({ memberId: row.memberId, amountCents: row.amountCents })),
        balanced: true,
        label: "Cuadra ✓",
      };
    } catch (error) {
      return failed(involved, error instanceof SplitError ? error.message : "Revisa la división.");
    }
  }

  const parts: SplitPart[] = [];
  for (const memberId of involved) {
    const raw = (values[`shares_${memberId}`] ?? "").trim();
    if (raw === "") {
      parts.push({ memberId, shares: 0 });
      continue;
    }
    if (!/^\d+$/.test(raw)) return failed(involved, "Las partes tienen que ser números enteros.");
    parts.push({ memberId, shares: Number(raw) });
  }
  try {
    const rows = computeShares(cents, "shares", parts);
    return {
      rows: rows.map((row) => ({ memberId: row.memberId, amountCents: row.amountCents })),
      balanced: true,
      label: "Cuadra ✓",
    };
  } catch (error) {
    return failed(involved, error instanceof SplitError ? error.message : "Revisa la división.");
  }
}

export type PayerView = {
  balanced: boolean;
  label: string;
  gapCents: number | null;
};

export function payerView(amountRaw: string, payerAmounts: Record<string, string>, personIds: string[]): PayerView {
  const cents = readMoney(amountRaw);
  if (cents === null || cents <= 0) return { balanced: false, label: "Escribe el monto.", gapCents: null };
  let sum = 0;
  for (const id of personIds) {
    const raw = (payerAmounts[id] ?? "").trim();
    if (!raw) continue;
    const parsed = readMoney(raw);
    if (parsed === null) return { balanced: false, label: "Revisa lo que pagó cada quien.", gapCents: null };
    sum += parsed;
  }
  const gap = cents - sum;
  return { balanced: gap === 0, label: moneyGap(gap), gapCents: gap };
}

/** Equal centavo amounts for the people who are in, keyed as exact_<id>. */
export function equalExact(amountRaw: string, ids: string[]): Record<string, string> | null {
  const cents = readMoney(amountRaw);
  if (cents === null || cents <= 0 || ids.length === 0) return null;
  const rows = computeShares(cents, "equal", ids.map((memberId) => ({ memberId })));
  return Object.fromEntries(rows.map((row) => [`exact_${row.memberId}`, (row.amountCents / 100).toFixed(2)]));
}

/** Percentages that sum to 100.00, keyed as percent_<id>. Extra basis points go to the earliest id. */
export function equalPercents(ids: string[]): Record<string, string> {
  if (ids.length === 0) return {};
  const base = Math.floor(10_000 / ids.length);
  const remainder = 10_000 - base * ids.length;
  const extra = new Set([...ids].sort((a, b) => a.localeCompare(b)).slice(0, remainder));
  return Object.fromEntries(ids.map((id) => [`percent_${id}`, ((base + (extra.has(id) ? 1 : 0)) / 100).toFixed(2)]));
}

export function equalShares(ids: string[]): Record<string, string> {
  return Object.fromEntries(ids.map((id) => [`shares_${id}`, "1"]));
}

export type SaveInput = {
  description: string;
  amount: string;
  spentOn: string;
  mode: SplitMode;
  involved: string[];
  values: Record<string, string>;
  multi: boolean;
  payerAmounts: Record<string, string>;
  personIds: string[];
};

export function saveBlocker(input: SaveInput): string | null {
  const cents = readMoney(input.amount);
  if (cents === null || cents <= 0) return "Escribe el monto.";
  if (input.description.trim().length < 2) return "Describe el gasto.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.spentOn)) return "Elige la fecha.";
  if (input.involved.length === 0) return "Elige al menos a una persona.";
  const split = splitView(input.amount, input.mode, input.involved, input.values);
  if (!split.balanced) return split.label;
  if (input.multi) {
    const payers = payerView(input.amount, input.payerAmounts, input.personIds);
    if (!payers.balanced) {
      if (payers.gapCents === null) return payers.label;
      if (payers.gapCents > 0) return `Faltan ${formatMXN(payers.gapCents)} de quien pagó.`;
      return `Te pasas por ${formatMXN(-payers.gapCents)} de quien pagó.`;
    }
  }
  return null;
}

export function summaryLine(input: {
  amount: string;
  meId: string;
  payerId: string;
  multi: boolean;
  payerAmounts: Record<string, string>;
  people: { id: string; name: string }[];
  involvedIds: string[];
  split: SplitView;
  mode: SplitMode;
}): string {
  const cents = readMoney(input.amount);
  const money = cents !== null && cents > 0 ? compactMXN(cents) : "Sin monto";
  const who = payerPhrase(input);
  const sharing = input.split.balanced
    ? input.split.rows.filter((row) => (row.amountCents ?? 0) > 0).length
    : input.involvedIds.length;
  const between =
    sharing <= 0
      ? "sin personas"
      : input.mode === "exact"
        ? "montos exactos"
        : input.mode === "percent"
          ? "por porcentaje"
          : input.mode === "shares"
            ? "por partes"
            : sharing === 1
              ? "solo 1 persona"
              : `se divide entre ${sharing}`;
  return `${money} · ${who} · ${between}`;
}

function payerPhrase(input: {
  meId: string;
  payerId: string;
  multi: boolean;
  payerAmounts: Record<string, string>;
  people: { id: string; name: string }[];
}): string {
  if (!input.multi) {
    if (input.payerId === input.meId) return "tú pagaste";
    const person = input.people.find((item) => item.id === input.payerId);
    return person ? `pagó ${firstName(person.name)}` : "falta quién pagó";
  }
  const paying = input.people.filter((person) => {
    const raw = (input.payerAmounts[person.id] ?? "").trim();
    if (!raw) return false;
    const cents = readMoney(raw);
    return cents !== null && cents > 0;
  });
  if (paying.length === 0) return "falta quién pagó";
  if (paying.length === 1) return paying[0].id === input.meId ? "tú pagaste" : `pagó ${firstName(paying[0].name)}`;
  return `pagaron ${paying.length}`;
}
