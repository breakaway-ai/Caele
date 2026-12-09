const MAX_CONCEPT = 40;

/** Concept shown in the payer's bank app. ASCII only, at most 40 characters. pey rejects the rest. */
export function buildConcept(label: string, demo: boolean): string {
  const name = label
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const text = `${demo ? "DEMO " : ""}Caele ${name}`.trim();
  return text.slice(0, MAX_CONCEPT).trim() || "Caele";
}

/** Numeric reference for pey: 1 to 7 digits, never "0". */
export function buildNumRef(): string {
  return String(Math.floor(1 + Math.random() * 9_999_999));
}
