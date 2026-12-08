import { parsePesos } from "./money";
import type { SplitMode } from "./split";

export type ParsedExpense = {
  amountCents: number;
  description: string;
  /**
   * Names as written, folded. "yo" is the sender.
   * Group-wide phrases ("todos", "los 3", "el grupo") stay intact for the resolver.
   */
  participants: string[];
  mode: SplitMode;
  /** Centavos for people with a fixed amount. Names missing here share what remains. */
  exactCents?: Record<string, number>;
  percents?: Record<string, number>;
  shareWeights?: Record<string, number>;
};

const SELF = new Set(["yo", "mi", "mio", "mia", "conmigo", "yo mismo", "conmigo mismo"]);

const COUNT_WORDS: Record<string, number> = {
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
};

export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/** Folds a name token. Pronouns that mean the sender become "yo". */
export function nameKey(raw: string): string {
  const name = foldText(raw)
    .replace(/[.]/g, "")
    .replace(/^(?:de|a|al|para|con)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  return SELF.has(name) ? "yo" : name;
}

export function parseNameList(raw: string): string[] {
  return raw
    .split(/\s+y\s+|,|\s+con\s+/)
    .map((part) => nameKey(part))
    .filter((part) => part.length > 0 && part !== "solo" && part !== "solamente");
}

/**
 * "todos", "los 3", "entre todos nosotros", "el grupo", "nosotros".
 * A counted phrase ("los 3") still has to match the real size of the group later.
 */
export function groupPhrase(raw: string): { kind: "all" } | { kind: "count"; count: number } | null {
  let name = nameKey(raw).replace(/^(?:dividido|repartido|partido)\s+/, "");
  name = name.replace(/^entre\s+/, "");
  if (/^(?:todos|todas)(?:\s+nosotros|\s+nosotras)?$/.test(name)) return { kind: "all" };
  if (/^(?:todo el grupo|el grupo|grupo|nosotros|nosotras)$/.test(name)) return { kind: "all" };
  const counted = name.match(
    /^(?:los|las)\s+(\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)$/,
  );
  if (!counted) return null;
  const count = COUNT_WORDS[counted[1]] ?? Number(counted[1]);
  if (!Number.isInteger(count) || count <= 0) return null;
  return { kind: "count", count };
}

export function normalizeUtterance(text: string): string {
  let rest = foldText(text).replace(/[¿?¡!]/g, "").replace(/\s+/g, " ").trim();
  const filler = /^(?:por eso|entonces|bueno|pues|oye|es que|a ver|ok|nada mas|nomas)\s*,?\s+/;
  for (let i = 0; i < 3 && filler.test(rest); i += 1) rest = rest.replace(filler, "");
  return rest;
}

/** Unequal wording. When the gateway is on, these lines are worth asking the model. */
export function hasUnequalCue(text: string): boolean {
  return /solo de|lo demas|el resto|lo que resta|lo que sobra|de esos|%|por ?ciento|el doble|la mitad|cada quien|cada uno/.test(
    normalizeUtterance(text),
  );
}

const AMOUNT = "(\\d{1,7}(?:\\.\\d{1,2})?)";
const STANDARD = new RegExp(
  `^(?:pague|gaste|puse|abone)\\s+\\$?\\s*${AMOUNT}\\s+(?:pesos\\s+)?(?:de|por|en)\\s+(.+?)\\s+(?:dividido\\s+|repartido\\s+|partido\\s+)?entre\\s+(.+)$`,
);
const BARE = new RegExp(
  `^(?:pague|gaste|puse|abone)\\s+\\$?\\s*${AMOUNT}\\s+(?:pesos\\s+)?(?:dividido\\s+|repartido\\s+|partido\\s+)?entre\\s+(.+)$`,
);
const EXACT = new RegExp(
  `^(?:pague|gaste|puse|abone)\\s+(?:unos|unas|un|una|los|las|el|la)?\\s*(.+?)\\s*,?\\s*fueron\\s+\\$?${AMOUNT}\\s+y\\s+de\\s+esos\\s+\\$?${AMOUNT}\\s+son\\s+(?:solo\\s+)?de\\s+(.+?)\\s*,?\\s*(?:lo demas|el resto|lo que resta|lo que sobra)\\s+(?:es de|entre|lo partimos entre|se parte entre)\\s+(.+)$`,
);

function equalExpense(amountCents: number, description: string, participants: string[]): ParsedExpense | null {
  if (participants.length === 0) return null;
  return { amountCents, description, participants, mode: "equal" };
}

/**
 * Reads a chat line such as "pagué 450 de tacos entre Ana, Luis y yo".
 * Returns null when the line is not an expense. The caller confirms before saving.
 */
export function parseExpenseUtterance(text: string): ParsedExpense | null {
  const folded = normalizeUtterance(text);
  const exact = folded.match(EXACT);
  if (exact) {
    const description = exact[1].replace(/^(?:unos|unas|un|una|los|las|el|la)\s+/, "").trim();
    const amountCents = parsePesos(exact[2]);
    const fixedCents = parsePesos(exact[3]);
    const fixed = parseNameList(exact[4]);
    const rest = parseNameList(exact[5]).filter((name) => !fixed.includes(name));
    if (!description || amountCents === null || fixedCents === null) return null;
    if (fixed.length !== 1 || rest.length === 0) return null;
    if (fixedCents <= 0 || fixedCents >= amountCents) return null;
    return {
      amountCents,
      description,
      participants: [...fixed, ...rest],
      mode: "exact",
      exactCents: { [fixed[0]]: fixedCents },
    };
  }

  const standard = folded.match(STANDARD);
  if (standard) {
    const amountCents = parsePesos(standard[1]);
    const description = standard[2].trim();
    const participants = parseNameList(standard[3]);
    if (amountCents === null || amountCents <= 0 || !description) return null;
    return equalExpense(amountCents, description, participants);
  }

  const bare = folded.match(BARE);
  if (bare) {
    const amountCents = parsePesos(bare[1]);
    const participants = parseNameList(bare[2]);
    if (amountCents === null || amountCents <= 0) return null;
    return equalExpense(amountCents, "", participants);
  }
  return null;
}

/**
 * A follow-up that only says who splits a gasto already in the draft:
 * "dividido entre marco, santiago y yo", "entre todos", "entre los 3".
 */
export function parseParticipantClause(text: string): string[] | null {
  const folded = normalizeUtterance(text);
  if (/\b(?:pague|gaste|puse|abone)\b/.test(folded) && /\d/.test(folded)) return null;
  if (/\bfueron\s+\d/.test(folded)) return null;
  if (groupPhrase(folded)) return [folded];
  const match = folded.match(
    /^(?:(?:que sea|mejor|entonces|por eso|ya sabes|solo|nada mas|nomas|ok|va)\s*,?\s*)*(?:(?:dividido|repartido|partido|dividelos|repartelo|se divide|se parte)\s+)?(?:entre|con)\s+(.+)$/,
  );
  if (!match) return null;
  const names = parseNameList(match[1]);
  return names.length > 0 ? names : null;
}

export function cleanDescription(raw: string | null | undefined): string {
  if (!raw) return "";
  const withoutSplit = raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(/\b(?:solo de|lo dem[aá]s|el resto|restante)\b/i)[0]
    .replace(/[,:;.\-–]+$/g, "")
    .trim();
  return withoutSplit.slice(0, 80).trim();
}

/** Drops a model description that uses words the person never said. */
export function descriptionIsGrounded(description: string, text: string): boolean {
  const words = foldText(description)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4);
  if (words.length === 0) return description.trim().length > 0;
  const haystack = foldText(text);
  return words.every((word) => haystack.includes(word));
}

const YES = /^(si|sip|ok|okay|dale|va|sale|simon|orale|confirmo|confirmado|caele|adelante|guardalo|guardar|jala|arre)$/;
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
  const folded = foldText(text).replace(/[¿?¡!.,]/g, "").replace(/\s+/g, " ").trim();
  if (BALANCE.test(folded)) return { type: "balance" };
  if (YES.test(folded)) return { type: "yes" };
  if (NO.test(folded) || /^no\b/.test(folded)) return { type: "no" };
  if (APPROVE.test(folded)) return { type: "approve" };
  const expense = parseExpenseUtterance(text);
  if (expense) return { type: "expense", expense };
  return { type: "unknown" };
}
