export const CATEGORIES = [
  { id: "comida", label: "Comida" },
  { id: "transporte", label: "Transporte" },
  { id: "hospedaje", label: "Hospedaje" },
  { id: "super", label: "Súper" },
  { id: "renta", label: "Renta y servicios" },
  { id: "salidas", label: "Salidas" },
  { id: "otro", label: "Otro" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? "Otro";
}
