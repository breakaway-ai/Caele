import { z } from "zod";
import { CATEGORIES, type CategoryId } from "@/lib/domain/categories";
import { classifyIva } from "@/lib/domain/itemized";
import { pesosToCents } from "@/lib/domain/money";

const categoryIds = CATEGORIES.map((item) => item.id) as [CategoryId, ...CategoryId[]];

/** What the model must return. Prices are pesos, not centavos. */
export const receiptExtractionSchema = z.object({
  merchant: z.string(),
  spentOn: z.string().nullable(),
  category: z.enum(categoryIds),
  items: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      unitPesos: z.number(),
      linePesos: z.number(),
    }),
  ),
  subtotalPesos: z.number().nullable(),
  taxPesos: z.number().nullable(),
  tipPesos: z.number().nullable(),
  discountPesos: z.number().nullable(),
  totalPesos: z.number(),
});

export type ReceiptExtraction = z.infer<typeof receiptExtractionSchema>;

export type MappedItem = {
  name: string;
  quantity: number;
  unitCents: number;
  lineCents: number;
};

export type MappedReceipt = {
  merchant: string;
  description: string;
  category: CategoryId;
  spentOn: string | null;
  items: MappedItem[];
  subtotalCents: number;
  /** IVA that should be added. Zero when prices already include it. */
  taxCents: number;
  /** True when the printed IVA is not inside the item prices. */
  ivaExclusive: boolean;
  tipCents: number;
  discountCents: number;
  totalCents: number;
  /** total − (items + applied IVA + tip − discount). */
  differenceCents: number;
};

function money(pesos: number | null | undefined): number {
  if (pesos === null || pesos === undefined || !Number.isFinite(pesos) || pesos < 0) return 0;
  return pesosToCents(pesos);
}

/** Turns a model object into centavos. Does not call a model. */
export function mapReceiptExtraction(raw: ReceiptExtraction): MappedReceipt | null {
  const totalCents = money(raw.totalPesos);
  if (totalCents <= 0) return null;
  const items: MappedItem[] = [];
  for (const item of raw.items) {
    const name = item.name.trim().slice(0, 80);
    const quantity = Math.max(1, Math.round(item.quantity || 1));
    let lineCents = money(item.linePesos);
    const unitCents = money(item.unitPesos);
    if (lineCents <= 0 && unitCents > 0) lineCents = unitCents * quantity;
    if (!name || lineCents <= 0) continue;
    items.push({ name, quantity, unitCents: unitCents || Math.round(lineCents / quantity), lineCents });
  }
  const subtotalCents = items.reduce((acc, item) => acc + item.lineCents, 0);
  const listedTax = money(raw.taxPesos);
  const tipCents = money(raw.tipPesos);
  const discountCents = money(raw.discountPesos);
  const reading = classifyIva({
    itemSumCents: subtotalCents,
    taxCents: listedTax,
    tipCents,
    discountCents,
    totalCents,
  });
  const spentOn = raw.spentOn && /^\d{4}-\d{2}-\d{2}$/.test(raw.spentOn) ? raw.spentOn : null;
  const merchant = raw.merchant.trim().slice(0, 80) || "Ticket";
  return {
    merchant,
    description: merchant,
    category: raw.category,
    spentOn,
    items,
    subtotalCents,
    taxCents: reading.exclusiveCents,
    ivaExclusive: reading.exclusiveCents > 0,
    tipCents,
    discountCents,
    totalCents,
    differenceCents: totalCents - (subtotalCents + reading.exclusiveCents + tipCents - discountCents),
  };
}
