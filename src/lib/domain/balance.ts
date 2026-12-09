import type { SplitMode } from "@/lib/domain/split";

function first(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

/** Second person when the signed-in user is one side of the debt. */
export function debtSentence(input: {
  meId: string;
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  amount: string;
}): string {
  if (input.fromId === input.meId) return `Le debes ${input.amount} a ${first(input.toName)}`;
  if (input.toId === input.meId) return `${first(input.fromName)} te debe ${input.amount}`;
  return `${input.fromName} le debe ${input.amount} a ${input.toName}`;
}

export function settledSentence(input: { meId: string; fromId: string; toId: string; fromName: string; toName: string }): string {
  if (input.fromId === input.meId) return `Ya no le debes a ${first(input.toName)}.`;
  if (input.toId === input.meId) return `${first(input.fromName)} ya no te debe.`;
  return `No hay una deuda de ${input.fromName} hacia ${input.toName}.`;
}

export function paidLine(input: {
  meId: string;
  payerIds: string[];
  nameOf: (id: string) => string;
  mode: SplitMode;
  shareCount: number;
}): string {
  const names = input.payerIds.map((id) => (id === input.meId ? "tú" : first(input.nameOf(id))));
  const who =
    names.length === 0
      ? "Alguien pagó"
      : names.length === 1 && names[0] === "tú"
        ? "Pagaste tú"
        : names.length === 1
          ? `Pagó ${names[0]}`
          : `Pagaron ${names.join(" y ")}`;
  const split =
    input.mode === "percent"
      ? "por porcentaje"
      : input.mode === "shares"
        ? "por partes"
        : input.mode === "exact"
          ? "montos exactos"
          : input.shareCount <= 1
            ? "solo 1 persona"
            : `entre ${input.shareCount}`;
  return `${who} · ${split}`;
}

export function paymentLine(input: {
  meId: string;
  debtorId: string;
  creditorId: string;
  debtorName: string;
  creditorName: string;
  amount: string;
  method: "cash" | "codi";
  status: string;
}): string {
  const how = input.method === "cash" ? "en efectivo" : "con CoDi";
  if (input.status !== "paid") return `Cobro ${how} de ${input.amount}, en espera`;
  if (input.debtorId === input.meId) return `Le pagaste ${input.amount} a ${first(input.creditorName)} ${how}`;
  if (input.creditorId === input.meId) return `${first(input.debtorName)} te pagó ${input.amount} ${how}`;
  return `${input.debtorName} le pagó ${input.amount} a ${input.creditorName} ${how}`;
}
