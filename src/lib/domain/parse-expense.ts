import { parsePesos } from "./money";

export type ParsedExpense = {
  amountCents: number;
  description: string;
  /** Names as written, lowercased, without accents. "yo" means the sender. */
  participants: string[];
};

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Reads a chat line such as "pagué 450 de tacos entre Ana, Luis y yo".
 * Returns null when the line is not an expense. The caller confirms before saving.
 */
export function parseExpenseUtterance(text: string): ParsedExpense | null {
  const folded = fold(text).replace(/\s+/g, " ");
  const match = folded.match(
    /^(?:pague|gaste|puse|abone)\s+\$?\s*(\d{1,7}(?:\.\d{1,2})?)\s+(?:pesos\s+)?(?:de|por|en)\s+(.+?)\s+entre\s+(.+)$/,
  );
  if (!match) return null;
  const amountCents = parsePesos(match[1]);
  if (amountCents === null || amountCents <= 0) return null;
  const description = match[2].trim();
  if (!description) return null;
  const participants = match[3]
    .split(/\s+y\s+|,|\s+con\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== "yo mismo");
  const normalized = participants.map((part) => (part === "mi" || part === "conmigo" ? "yo" : part));
  if (!normalized.includes("yo") && !normalized.some((part) => part !== "yo")) return null;
  if (normalized.length === 0) return null;
  return { amountCents, description, participants: normalized };
}

const YES = /^(si|ok|okay|dale|va|sale|confirmo|confirmado|caele|adelante|guardalo|guardar)$/;
const NO = /^(no|nel|nop|cancela|cancelar|olvidalo|mejor no)$/;
const APPROVE = /^(apruebo|aprobado|de acuerdo|va la resolucion|si apruebo)$/;
const BALANCE = /(cuanto debo|cuanto les debo|como vamos|mis saldos|mi saldo|que debo)/;

export type UtteranceIntent =
  | { type: "expense"; expense: ParsedExpense }
  | { type: "yes" }
  | { type: "no" }
  | { type: "approve" }
  | { type: "balance" }
  | { type: "unknown" };

export function classifyUtterance(text: string): UtteranceIntent {
  const folded = fold(text).replace(/[¿?¡!.,]/g, "").replace(/\s+/g, " ").trim();
  if (BALANCE.test(folded)) return { type: "balance" };
  if (YES.test(folded)) return { type: "yes" };
  if (NO.test(folded) || /^no\b/.test(folded)) return { type: "no" };
  if (APPROVE.test(folded)) return { type: "approve" };
  const expense = parseExpenseUtterance(text);
  if (expense) return { type: "expense", expense };
  return { type: "unknown" };
}
