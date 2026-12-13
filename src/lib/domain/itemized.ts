import { formatMXN } from "@/lib/domain/money";

export type AdjustmentMode = "proportional" | "even";

export type ItemLine = {
  id: string;
  name: string;
  quantity: number;
  lineCents: number;
};

export type ItemAssignment = {
  itemId: string;
  personId: string;
  /** Null splits the line evenly. A number is how many units this person had. */
  units: number | null;
};

export type PreparedAssignments =
  | { ok: true; assignments: ItemAssignment[] }
  | { ok: false; error: string };

/**
 * Equal split when every unit box is empty.
 * A partial fill is an error, and a number has to be an integer greater than zero
 * whose sum does not pass the quantity. Never emits 0: the database rejects it.
 */
export function prepareAssignments(items: ItemLine[], assignments: ItemAssignment[]): PreparedAssignments {
  const byItem = new Map<string, ItemAssignment[]>();
  for (const row of assignments) {
    if (!row.itemId || !row.personId) continue;
    const list = byItem.get(row.itemId) ?? [];
    list.push(row);
    byItem.set(row.itemId, list);
  }
  const out: ItemAssignment[] = [];
  for (const item of items) {
    const rows = byItem.get(item.id) ?? [];
    const specified = rows.filter((row) => row.units !== null && row.units !== undefined);
    if (specified.length === 0) {
      for (const row of rows) out.push({ itemId: row.itemId, personId: row.personId, units: null });
      continue;
    }
    if (specified.length !== rows.length) {
      return { ok: false, error: "Completa las unidades o déjalas vacías para partirlo igual." };
    }
    let sum = 0;
    for (const row of specified) {
      const units = row.units ?? 0;
      if (!Number.isInteger(units) || units <= 0) {
        return { ok: false, error: "Las unidades tienen que ser enteros mayores a cero." };
      }
      sum += units;
      out.push({ itemId: row.itemId, personId: row.personId, units });
    }
    if (sum > Math.max(1, item.quantity)) {
      return { ok: false, error: "Las unidades no pueden pasar de la cantidad." };
    }
  }
  return { ok: true, assignments: out };
}

export type ItemizedInput = {
  items: ItemLine[];
  assignments: ItemAssignment[];
  taxCents: number;
  tipCents: number;
  discountCents: number;
  /** Servicio, envío and similar charges. */
  extraCents?: number;
  totalCents: number;
  mode: AdjustmentMode;
};

export type PersonSlice = {
  personId: string;
  itemsCents: number;
  taxCents: number;
  tipCents: number;
  discountCents: number;
  extraCents: number;
  differenceCents: number;
  totalCents: number;
};

export type IvaReading = {
  /** IVA printed apart from the prices, which has to be added. */
  exclusiveCents: number;
  /** IVA printed only for information, already inside the prices. */
  includedCents: number;
};

/**
 * In Mexico the prices on a ticket usually already include IVA.
 * Add it only when subtotal + IVA (+ tip − discount) explains the total
 * and leaving it out does not.
 */
export function classifyIva(input: {
  itemSumCents: number;
  taxCents: number;
  tipCents: number;
  discountCents: number;
  totalCents: number;
}): IvaReading {
  const tax = Math.max(0, Math.round(input.taxCents));
  if (tax === 0 || input.totalCents <= 0) return { exclusiveCents: 0, includedCents: 0 };
  const withTax = input.itemSumCents + tax + input.tipCents - input.discountCents;
  const withoutTax = input.itemSumCents + input.tipCents - input.discountCents;
  const exclusiveGap = Math.abs(withTax - input.totalCents);
  const includedGap = Math.abs(withoutTax - input.totalCents);
  if (exclusiveGap <= 1 && includedGap > 1) return { exclusiveCents: tax, includedCents: 0 };
  return { exclusiveCents: 0, includedCents: tax };
}

export type ItemizedResult = {
  itemSumCents: number;
  assignedCents: number;
  unassignedCents: number;
  explainedCents: number;
  /** total − (items + tax + tip − discount). Zero means the ticket adds up. */
  differenceCents: number;
  perPerson: PersonSlice[];
};

function allocateCents(total: number, weights: { id: string; weight: number }[]): Map<string, number> {
  const rows = weights.filter((row) => row.weight > 0);
  const out = new Map<string, number>(weights.map((row) => [row.id, 0]));
  if (total === 0 || rows.length === 0) return out;
  const sum = rows.reduce((acc, row) => acc + row.weight, 0);
  const parts = rows.map((row) => {
    const exact = (total * row.weight) / sum;
    const floor = Math.floor(exact);
    return { id: row.id, floor, frac: exact - floor };
  });
  let remainder = total - parts.reduce((acc, row) => acc + row.floor, 0);
  const order = [...parts].sort((a, b) => b.frac - a.frac || a.id.localeCompare(b.id));
  const extra = new Map<string, number>();
  for (const row of order) {
    if (remainder <= 0) break;
    extra.set(row.id, 1);
    remainder -= 1;
  }
  for (const row of parts) out.set(row.id, row.floor + (extra.get(row.id) ?? 0));
  return out;
}

/** One line, in centavos, across the people who had it. Unclaimed units stay out. */
export function splitLine(item: ItemLine, assignments: ItemAssignment[]): Map<string, number> {
  const mine = assignments.filter((row) => row.itemId === item.id && row.personId);
  if (mine.length === 0 || item.lineCents <= 0) return new Map();
  const byUnits = mine.some((row) => row.units !== null);
  if (!byUnits) {
    return allocateCents(
      item.lineCents,
      mine.map((row) => ({ id: row.personId, weight: 1 })),
    );
  }
  const claimed = mine.reduce((acc, row) => acc + Math.max(0, row.units ?? 0), 0);
  const quantity = Math.max(1, item.quantity);
  const open = Math.max(0, quantity - claimed);
  const weights = [
    ...mine.filter((row) => (row.units ?? 0) > 0).map((row) => ({ id: row.personId, weight: row.units ?? 0 })),
    ...(open > 0 ? [{ id: "__open", weight: open }] : []),
  ];
  const shares = allocateCents(item.lineCents, weights);
  shares.delete("__open");
  return shares;
}

export function settleItemized(input: ItemizedInput): ItemizedResult {
  const itemSumCents = input.items.reduce((acc, item) => acc + Math.max(0, item.lineCents), 0);
  const itemsCents = new Map<string, number>();
  for (const item of input.items) {
    for (const [personId, cents] of splitLine(item, input.assignments)) {
      itemsCents.set(personId, (itemsCents.get(personId) ?? 0) + cents);
    }
  }
  const assignedCents = [...itemsCents.values()].reduce((acc, cents) => acc + cents, 0);
  const unassignedCents = itemSumCents - assignedCents;
  const taxCents = Math.max(0, input.taxCents);
  const tipCents = Math.max(0, input.tipCents);
  const discountCents = Math.max(0, input.discountCents);
  const extraCents = Math.max(0, input.extraCents ?? 0);
  const explainedCents = itemSumCents + taxCents + tipCents + extraCents - discountCents;
  const differenceCents = input.totalCents - explainedCents;

  const people = [...itemsCents.keys()].sort((a, b) => a.localeCompare(b));
  const weights =
    input.mode === "even" || people.every((id) => (itemsCents.get(id) ?? 0) === 0)
      ? people.map((id) => ({ id, weight: 1 }))
      : people.map((id) => ({ id, weight: itemsCents.get(id) ?? 0 }));
  const tax = allocateCents(taxCents, weights);
  const tip = allocateCents(tipCents, weights);
  const discount = allocateCents(discountCents, weights);
  const extra = allocateCents(extraCents, weights);
  const difference = allocateCents(differenceCents, weights);

  const perPerson: PersonSlice[] = people.map((personId) => {
    const items = itemsCents.get(personId) ?? 0;
    const taxPart = tax.get(personId) ?? 0;
    const tipPart = tip.get(personId) ?? 0;
    const discountPart = discount.get(personId) ?? 0;
    const extraPart = extra.get(personId) ?? 0;
    const differencePart = difference.get(personId) ?? 0;
    return {
      personId,
      itemsCents: items,
      taxCents: taxPart,
      tipCents: tipPart,
      discountCents: discountPart,
      extraCents: extraPart,
      differenceCents: differencePart,
      totalCents: items + taxPart + tipPart + extraPart - discountPart + differencePart,
    };
  });

  return { itemSumCents, assignedCents, unassignedCents, explainedCents, differenceCents, perPerson };
}

/** Which chip matches a tip already printed on the ticket. */
export function tipChoiceFor(itemSumCents: number, tipCents: number): "none" | "10" | "15" | "other" {
  if (tipCents <= 0) return "none";
  if (Math.abs(tipFromPercent(itemSumCents, 10) - tipCents) <= 1) return "10";
  if (Math.abs(tipFromPercent(itemSumCents, 15) - tipCents) <= 1) return "15";
  return "other";
}

/** Tip as a percent of the items, in centavos. */
export function tipFromPercent(itemSumCents: number, percent: number): number {
  if (!Number.isFinite(percent) || percent < 0) return 0;
  return Math.round((Math.max(0, itemSumCents) * percent) / 100);
}

/** One status for the ticket. Unassigned money wins over "the total matches". */
export function ticketBanner(input: {
  unassignedCents: number;
  computedCents: number;
  scannedCents: number | null;
  negative: boolean;
}): { tone: "ok" | "info" | "bad"; text: string } {
  if (input.negative) return { tone: "bad", text: "El reparto deja a alguien en negativo." };
  if (input.unassignedCents > 0) return { tone: "bad", text: `Faltan ${formatMXN(input.unassignedCents)} por asignar.` };
  if (input.scannedCents !== null && input.scannedCents !== input.computedCents) {
    const gap = input.scannedCents - input.computedCents;
    const verb = gap > 0 ? "está corta" : "se pasa";
    return {
      tone: "info",
      text: `El ticket dice ${formatMXN(input.scannedCents)}. Esta cuenta ${verb} por ${formatMXN(Math.abs(gap))}. Revisa la propina o el IVA.`,
    };
  }
  if (input.computedCents > 0 && input.scannedCents !== null) return { tone: "ok", text: "Coincide con el total." };
  if (input.computedCents > 0) return { tone: "ok", text: "Listo para guardar." };
  return { tone: "bad", text: "Agrega los platillos." };
}
