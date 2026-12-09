import type { CategoryId } from "./categories";

/**
 * A taquería ticket the way it usually prints in Mexico:
 * each line is the line total, IVA is already inside those prices, and there is no tip.
 * 236.00 includes 32.55 of IVA (16%).
 */
export const SAMPLE_TICKET = {
  merchant: "Taquería El Pastor",
  description: "Taquería El Pastor",
  category: "comida" as CategoryId,
  spentOn: "2026-12-08",
  items: [
    { name: "Tacos al pastor", quantity: 2, lineCents: 5_600 },
    { name: "Quesadilla", quantity: 1, lineCents: 4_500 },
    { name: "Agua de horchata", quantity: 3, lineCents: 7_500 },
    { name: "Guacamole", quantity: 1, lineCents: 6_000 },
  ],
  taxCents: 3_255,
  tipCents: 0,
  discountCents: 0,
  totalCents: 23_600,
};
