import type { Profile, StoredReceipt } from "@/lib/data/types";
import type { CategoryId } from "@/lib/domain/categories";
import { settleItemized, type AdjustmentMode, type ItemAssignment, type ItemLine } from "@/lib/domain/itemized";
import { computeShares, type SplitMode, type SplitPart } from "@/lib/domain/split";
import { AppError, db } from "./common";
import { saveExpense } from "./expenses";

export type ItemizedSave = {
  groupId: string;
  merchant: string;
  description: string;
  category: CategoryId | string;
  spentOn: string;
  notes: string | null;
  totalCents: number;
  taxCents: number;
  tipCents: number;
  discountCents: number;
  extraCents?: number;
  adjustmentMode: AdjustmentMode;
  splitMode: "itemized" | SplitMode;
  payerId: string;
  items: ItemLine[];
  assignments: ItemAssignment[];
  parts: SplitPart[];
  receipt?: { bytes: Uint8Array; contentType: string } | null;
};

export async function saveItemizedExpense(profile: Profile, input: ItemizedSave) {
  if (input.items.length === 0) throw new AppError("Agrega al menos un platillo.");
  if (input.items.some((item) => !item.name.trim() || item.lineCents <= 0 || item.quantity < 1)) {
    throw new AppError("Cada platillo necesita nombre, cantidad y precio.");
  }
  const settled = settleItemized({
    items: input.items,
    assignments: input.assignments,
    taxCents: input.taxCents,
    tipCents: input.tipCents,
    discountCents: input.discountCents,
    extraCents: input.extraCents ?? 0,
    totalCents: input.totalCents,
    mode: input.adjustmentMode,
  });
  let parts = input.parts;
  let splitMode: SplitMode = input.splitMode === "itemized" ? "exact" : input.splitMode;
  if (input.splitMode === "itemized") {
    if (settled.unassignedCents !== 0) throw new AppError("Todavía hay platillos sin asignar.");
    if (settled.differenceCents !== 0) {
      throw new AppError("La suma de platillos y propina no cuadra con el total. Revisa los precios.");
    }
    if (settled.perPerson.length === 0 || settled.perPerson.some((row) => row.totalCents < 0)) {
      throw new AppError("El reparto deja a alguien en negativo. Revisa la propina y los descuentos.");
    }
    parts = settled.perPerson.map((row) => ({ memberId: row.personId, exactCents: row.totalCents }));
    splitMode = "exact";
  }
  computeShares(input.totalCents, splitMode, parts);
  const expense = await saveExpense(profile, {
    groupId: input.groupId,
    amountCents: input.totalCents,
    description: input.description || input.merchant || "Ticket",
    category: input.category,
    spentOn: input.spentOn,
    notes: input.notes,
    splitMode,
    payers: [{ personId: input.payerId, amountCents: input.totalCents }],
    parts,
    receipt: input.receipt,
  });
  const stored: StoredReceipt = {
    header: {
      expenseId: expense.id,
      merchant: input.merchant.trim() || null,
      taxCents: input.taxCents,
      tipCents: input.tipCents,
      discountCents: input.discountCents,
      extraCents: input.extraCents ?? 0,
      adjustmentMode: input.adjustmentMode,
    },
    items: input.items.map((item, position) => ({
      id: item.id,
      expenseId: expense.id,
      position,
      name: item.name.trim(),
      quantity: item.quantity,
      unitCents: Math.round(item.lineCents / item.quantity),
      lineCents: item.lineCents,
    })),
    assignments: input.assignments
      .filter((row) => input.items.some((item) => item.id === row.itemId))
      .map((row) => ({ itemId: row.itemId, personId: row.personId, units: row.units })),
  };
  await db().replaceReceipt(stored);
  return expense;
}
