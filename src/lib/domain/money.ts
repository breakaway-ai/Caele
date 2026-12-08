const mxn = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 125050 -> "$1,250.50" in es-MX. */
export function formatMXN(cents: number): string {
  return mxn.format(cents / 100);
}

/** Centavos to the peso amount the pey API expects (two decimals). */
export function centsToPesos(cents: number): number {
  return Math.round(cents) / 100;
}

/** Peso amount from pey to integer centavos. */
export function pesosToCents(pesos: number): number {
  if (!Number.isFinite(pesos)) throw new Error("Monto inválido");
  return Math.round(pesos * 100);
}

/** Parses "450", "450.50" or "1,250.50" into centavos. Returns null if it is not money. */
export function parsePesos(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$\s]/g, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = pesosToCents(Number(cleaned));
  return cents >= 0 ? cents : null;
}
