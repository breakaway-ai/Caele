import { computeShares, SplitError, type SplitMode, type SplitPart } from "./split";
import { groupPhrase, nameKey, type ParsedExpense } from "./parse-expense";

export type SplitPerson = {
  id: string;
  displayName: string;
  phone10: string;
};

export type SplitInstruction = {
  amountCents: number;
  participants: string[];
  mode: SplitMode;
  exactCents?: Record<string, number>;
  percents?: Record<string, number>;
  shareWeights?: Record<string, number>;
};

export type ResolvedLine = {
  memberId: string;
  name: string;
  amountCents: number;
};

export type ResolvedSplit = {
  mode: SplitMode;
  parts: SplitPart[];
  lines: ResolvedLine[];
};

type Bucket = {
  memberId: string;
  displayName: string;
  exactCents?: number;
  percent?: number;
  shares?: number;
};

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function scoreName(query: string, displayName: string): number {
  const full = fold(displayName);
  const tokens = full.split(/\s+/).filter(Boolean);
  const queryTokens = query.split(/\s+/).filter(Boolean);
  if (!query || !full) return 0;
  if (full === query) return 100;
  if (tokens[0] === query) return 92;
  if (queryTokens.length > 1 && queryTokens.every((token) => tokens.includes(token))) return 88;
  if (tokens.some((token) => token === query)) return 84;
  if (query.length >= 4 && full.startsWith(query) && full.length > query.length) return 76;
  if (query.length >= 3 && tokens.some((token) => token.startsWith(query) && token.length > query.length)) return 70;
  return 0;
}

export function matchMember(raw: string, members: SplitPerson[]): SplitPerson | "ambiguous" | null {
  const query = nameKey(raw);
  if (!query || query === "yo" || groupPhrase(query)) return null;
  const ranked = members
    .map((member) => ({ member, score: scoreName(query, member.displayName) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.member.displayName.localeCompare(b.member.displayName, "es"));
  if (ranked.length === 0) return null;
  const top = ranked[0].score;
  const winners = ranked.filter((row) => row.score === top);
  if (winners.length > 1) return "ambiguous";
  return winners[0].member;
}

function roster(members: SplitPerson[]): string {
  return members.map((member) => member.displayName).join(", ");
}

function fail(message: string): { error: string } {
  return { error: message };
}

function compute(amountCents: number, mode: SplitMode, parts: SplitPart[]) {
  try {
    return computeShares(amountCents, mode, parts);
  } catch (error) {
    return fail(error instanceof SplitError ? error.message : "No se pudo dividir el gasto.");
  }
}

/**
 * Stated centavos (not remainder shares) keyed by member id.
 * Returns null when a stated name does not match exactly one person.
 */
export function explicitMemberCents(
  instruction: SplitInstruction,
  members: SplitPerson[],
  phone10: string,
): Map<string, number> | null {
  const map = new Map<string, number>();
  for (const [raw, cents] of Object.entries(instruction.exactCents ?? {})) {
    const key = nameKey(raw);
    if (!key || groupPhrase(key)) continue;
    const member =
      key === "yo" ? (members.find((item) => item.phone10 === phone10) ?? null) : matchMember(key, members);
    if (!member || member === "ambiguous") return null;
    if (!map.has(member.id)) map.set(member.id, cents);
  }
  return map;
}

function lookup<T>(table: Record<string, T> | undefined, raw: string): T | undefined {
  if (!table) return undefined;
  const key = nameKey(raw);
  return table[key] ?? table[raw];
}

/**
 * Turns a draft into the parts that will be saved.
 * Equal, percent, and share splits use the same largest-remainder rule as the rest of the app,
 * with ties broken by member id. Exact leftovers are split that way and then stored as centavos.
 */
export function resolveSplit(
  instruction: SplitInstruction,
  members: SplitPerson[],
  phone10: string,
): ResolvedSplit | { error: string } {
  if (!Number.isInteger(instruction.amountCents) || instruction.amountCents <= 0) {
    return fail("El monto tiene que ser mayor a cero.");
  }
  if (instruction.participants.length === 0) return fail("Dime entre quiénes se parte.");
  if (members.length === 0) return fail("El grupo no tiene personas.");

  const mentions: Bucket[] = [];
  const pushMember = (member: SplitPerson, raw: string) => {
    mentions.push({
      memberId: member.id,
      displayName: member.displayName,
      exactCents: lookup(instruction.exactCents, raw),
      percent: lookup(instruction.percents, raw),
      shares: lookup(instruction.shareWeights, raw),
    });
  };

  for (const raw of instruction.participants) {
    const key = nameKey(raw);
    const phrase = groupPhrase(key);
    if (phrase) {
      if (phrase.kind === "count" && phrase.count !== members.length) {
        return fail(`En el grupo son ${members.length}, no ${phrase.count}. Si van todos, di "entre todos".`);
      }
      for (const member of members) pushMember(member, raw);
      continue;
    }
    if (key === "yo") {
      const me = members.find((member) => member.phone10 === phone10);
      if (!me) return fail("No estás en ese grupo.");
      pushMember(me, raw);
      continue;
    }
    const hit = matchMember(raw, members);
    if (hit === "ambiguous") {
      return fail(`Hay más de una persona para "${raw}". En el grupo están: ${roster(members)}.`);
    }
    if (!hit) return fail(`No ubico a "${raw}". En el grupo están: ${roster(members)}.`);
    pushMember(hit, raw);
  }

  const buckets: Bucket[] = [];
  for (const mention of mentions) {
    const existing = buckets.find((bucket) => bucket.memberId === mention.memberId);
    if (!existing) {
      buckets.push({ ...mention });
      continue;
    }
    // "marco" and "yo" are one person. Keep a single part; don't add the amounts twice.
    if (existing.exactCents === undefined && mention.exactCents !== undefined) existing.exactCents = mention.exactCents;
    if (existing.percent === undefined && mention.percent !== undefined) existing.percent = mention.percent;
    if (existing.shares === undefined && mention.shares !== undefined) existing.shares = mention.shares;
  }
  if (buckets.length === 0) return fail("Dime entre quiénes se parte.");

  let mode = instruction.mode;
  const anyExact = buckets.some((bucket) => bucket.exactCents !== undefined);
  const anyPercent = buckets.some((bucket) => bucket.percent !== undefined);
  const anyShares = buckets.some((bucket) => bucket.shares !== undefined);
  if (mode === "exact" && !anyExact) mode = "equal";
  if (mode === "percent" && !anyPercent) mode = "equal";
  if (mode === "shares" && !anyShares) mode = "equal";

  if (mode === "exact") {
    const specified = buckets.filter((bucket) => bucket.exactCents !== undefined);
    const open = buckets.filter((bucket) => bucket.exactCents === undefined);
    for (const bucket of specified) {
      if (!Number.isInteger(bucket.exactCents) || (bucket.exactCents ?? 0) < 0) {
        return fail("Cada monto exacto tiene que ser cero o más, en centavos.");
      }
    }
    const specifiedSum = specified.reduce((acc, bucket) => acc + (bucket.exactCents ?? 0), 0);
    if (specifiedSum > instruction.amountCents) return fail("Esos montos se pasan del total.");
    const remainder = instruction.amountCents - specifiedSum;
    if (open.length === 0 && remainder !== 0) return fail("Los montos exactos tienen que sumar el total del gasto.");
    if (open.length > 0 && remainder <= 0) {
      return fail("Esos montos ya cubren el total y queda alguien sin parte.");
    }
    if (open.length > 0) {
      const shared = compute(
        remainder,
        "equal",
        open.map((bucket) => ({ memberId: bucket.memberId })),
      );
      if ("error" in shared) return shared;
      for (const row of shared) {
        const bucket = open.find((item) => item.memberId === row.memberId);
        if (bucket) bucket.exactCents = row.amountCents;
      }
    }
    const parts = buckets.map((bucket) => ({ memberId: bucket.memberId, exactCents: bucket.exactCents ?? 0 }));
    const saved = compute(instruction.amountCents, "exact", parts);
    if ("error" in saved) return saved;
    return { mode: "exact", parts, lines: linesFrom(buckets, saved) };
  }

  if (mode === "percent") {
    const open = buckets.filter((bucket) => bucket.percent === undefined);
    const known = buckets.filter((bucket) => bucket.percent !== undefined);
    let knownSum = 0;
    for (const bucket of known) {
      const percent = bucket.percent ?? 0;
      if (!Number.isFinite(percent) || percent < 0) return fail("Cada porcentaje tiene que ser cero o más.");
      const points = Math.round(percent * 100);
      if (Math.abs(points / 100 - percent) > 0.001) return fail("Los porcentajes aceptan hasta dos decimales.");
      knownSum += points;
    }
    if (knownSum > 10_000) return fail("Los porcentajes se pasan de 100.");
    const remaining = 10_000 - knownSum;
    if (open.length === 0 && remaining !== 0) return fail("Los porcentajes tienen que sumar 100.");
    if (open.length > 0 && remaining <= 0) return fail("Esos porcentajes ya cubren el 100 y queda alguien sin parte.");
    if (open.length > 0) {
      const shared = compute(
        remaining,
        "equal",
        open.map((bucket) => ({ memberId: bucket.memberId })),
      );
      if ("error" in shared) return shared;
      for (const row of shared) {
        const bucket = open.find((item) => item.memberId === row.memberId);
        if (bucket) bucket.percent = row.amountCents / 100;
      }
    }
    const parts = buckets.map((bucket) => ({ memberId: bucket.memberId, percent: bucket.percent ?? 0 }));
    const saved = compute(instruction.amountCents, "percent", parts);
    if ("error" in saved) return saved;
    return { mode: "percent", parts, lines: linesFrom(buckets, saved) };
  }

  if (mode === "shares") {
    for (const bucket of buckets) {
      if (bucket.shares === undefined) return fail(`Me falta cuántas partes le tocan a ${bucket.displayName}.`);
      if (!Number.isInteger(bucket.shares) || bucket.shares < 0) {
        return fail("Las partes tienen que ser números enteros, cero o más.");
      }
    }
    const parts = buckets.map((bucket) => ({ memberId: bucket.memberId, shares: bucket.shares ?? 0 }));
    const saved = compute(instruction.amountCents, "shares", parts);
    if ("error" in saved) return saved;
    return { mode: "shares", parts, lines: linesFrom(buckets, saved) };
  }

  const parts = buckets.map((bucket) => ({ memberId: bucket.memberId }));
  const saved = compute(instruction.amountCents, "equal", parts);
  if ("error" in saved) return saved;
  return { mode: "equal", parts, lines: linesFrom(buckets, saved) };
}

function linesFrom(buckets: Bucket[], saved: { memberId: string; amountCents: number }[]): ResolvedLine[] {
  const amounts = new Map(saved.map((row) => [row.memberId, row.amountCents]));
  return buckets.map((bucket) => ({
    memberId: bucket.memberId,
    name: bucket.displayName,
    amountCents: amounts.get(bucket.memberId) ?? 0,
  }));
}

export function instructionFromExpense(expense: ParsedExpense, amountCents = expense.amountCents): SplitInstruction {
  return {
    amountCents,
    participants: expense.participants,
    mode: expense.mode,
    exactCents: expense.exactCents,
    percents: expense.percents,
    shareWeights: expense.shareWeights,
  };
}
