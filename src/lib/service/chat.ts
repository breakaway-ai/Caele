import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import { aiModel } from "@/lib/env";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import {
  classifyUtterance,
  cleanDescription,
  descriptionIsGrounded,
  foldText,
  hasUnequalCue,
  nameKey,
  parseParticipantClause,
  type ParsedExpense,
} from "@/lib/domain/parse-expense";
import {
  explicitMemberCents,
  instructionFromExpense,
  resolveSplit,
  type ResolvedLine,
  type SplitInstruction,
} from "@/lib/domain/resolve-split";
import type { SplitMode } from "@/lib/domain/split";
import { todayMX } from "@/lib/domain/time";
import type { BotDraft, Group, Member } from "@/lib/data/types";
import { notify } from "@/lib/whatsapp/send";
import { AppError, db, groupBooks } from "./common";
import { saveExpenseAs } from "./groups";
import { approveByPhone } from "./settlements";

function fold(value: string): string {
  return foldText(value);
}

export async function handleChat(input: {
  phone10: string;
  text: string;
  waMessageId?: string;
  sampleTicket?: boolean;
  imageBase64?: string;
}): Promise<string> {
  if (input.waMessageId && (await db().hasMessage(input.waMessageId))) return "";
  const body = input.text.trim() || (input.sampleTicket ? "[ticket de ejemplo]" : input.imageBase64 ? "[foto de ticket]" : "");
  await db().insertMessage({
    id: crypto.randomUUID(),
    phone10: input.phone10,
    direction: "in",
    body,
    waMessageId: input.waMessageId ?? null,
    createdAt: new Date().toISOString(),
  });
  const reply = await answer(input);
  await notify(input.phone10, reply);
  return reply;
}

async function answer(input: { phone10: string; text: string; sampleTicket?: boolean; imageBase64?: string }): Promise<string> {
  const groups = await db().groupsForPhone(input.phone10);
  if (groups.length === 0) {
    return "No te encuentro en ningún grupo de Cáele. Pídele a quien arma la cuenta que te agregue con este celular.";
  }

  if (input.sampleTicket || input.imageBase64) {
    const extracted = input.sampleTicket
      ? { amountCents: 18_600, description: "cuenta del restaurante" }
      : await readTicket(input.imageBase64 ?? "");
    if (!extracted) {
      return "No pude leer el total del ticket. Escríbeme, por ejemplo: pagué 186 de la cena entre Ana y yo.";
    }
    const draft: BotDraft = {
      phone10: input.phone10,
      groupId: groups.length === 1 ? groups[0].id : null,
      amountCents: extracted.amountCents,
      description: extracted.description,
      participants: [],
      splitMode: "equal",
      category: "comida",
      spentOn: todayMX(),
      updatedAt: new Date().toISOString(),
    };
    await db().saveDraft(draft);
    const where = groups.length === 1 ? "" : ` ¿En qué grupo: ${groups.map((group) => group.name).join(" o ")}?`;
    return `Vi ${formatMXN(extracted.amountCents)} de ${extracted.description}.${where} ¿Entre quiénes lo partimos? Por ejemplo: entre Ana, Luis y yo.`;
  }

  let draft = await db().draft(input.phone10);
  const text = input.text.trim();
  const intent = classifyUtterance(text);
  const trustAmount = /\d/.test(text);

  if (intent.type === "balance") return balanceReply(input.phone10, groups);
  if (intent.type === "approve") return approveByPhone(input.phone10);
  if (intent.type === "yes") {
    if (draft?.amountCents && draft.description && draft.participants.length > 0) return commitDraft(input.phone10, draft, groups);
    return "Todavía no tengo un gasto completo para guardar. Dime el monto, qué fue y entre quiénes.";
  }
  if (intent.type === "no") {
    if (!draft) return "No hay nada pendiente.";
    await db().clearDraft(input.phone10);
    return "Listo, no guardé nada.";
  }

  if (draft && !draft.groupId && groups.length > 1) {
    const group = matchGroup(groups, text);
    if (group) {
      draft = { ...draft, groupId: group.id, updatedAt: new Date().toISOString() };
      await db().saveDraft(draft);
      if (!draft.amountCents || !draft.description || draft.participants.length === 0) {
        return "Va. ¿Entre quiénes lo partimos?";
      }
      return confirmDraft(draft, groups);
    }
  }

  // A follow-up that only names people must keep the pending amount and concept.
  const clause = parseParticipantClause(text);
  if (clause) {
    if (!draft?.amountCents) {
      return "Me falta el monto y de qué fue. Por ejemplo: pagué 623 de la renta de zapatos entre todos.";
    }
    const next = materialize(
      input.phone10,
      { amountCents: 0, description: "", participants: clause, mode: "equal" },
      draft,
      groups,
      false,
    );
    await db().saveDraft(next);
    return confirmDraft(next, groups);
  }

  const ruled = intent.type === "expense" ? intent.expense : null;
  const ruledDraft = ruled ? materialize(input.phone10, ruled, draft, groups, trustAmount) : null;
  const ruledMembers = ruledDraft ? await membersFor(ruledDraft, groups) : null;
  const skipModel = ruledDraft !== null && assess(ruledDraft, ruledMembers) === "ok" && !hasUnequalCue(text);

  const interpreted = skipModel ? null : await interpretWithModel(text, groups, input.phone10, draft);
  const modeled = interpreted?.expense ?? null;
  const chosen = await chooseDraft(input.phone10, ruled, modeled, draft, groups, trustAmount);
  if (chosen) {
    await db().saveDraft(chosen);
    return confirmDraft(chosen, groups);
  }

  if (interpreted?.action === "balance") return balanceReply(input.phone10, groups);
  if (interpreted?.action === "approve") return approveByPhone(input.phone10);
  if (interpreted?.action === "yes" && draft?.amountCents && draft.description && draft.participants.length > 0) {
    return commitDraft(input.phone10, draft, groups);
  }
  if (interpreted?.action === "no" && draft) {
    await db().clearDraft(input.phone10);
    return "Listo, no guardé nada.";
  }
  if (draft?.amountCents && draft.description) {
    return `Sigo con ${formatMXN(draft.amountCents)} de ${draft.description}. ¿Entre quiénes lo partimos? Por ejemplo: entre Ana, Luis y yo, o entre todos.`;
  }
  if (interpreted?.action === "chat" && interpreted.reply) return interpreted.reply;

  return "Puedo anotar un gasto si me dices, por ejemplo: pagué 450 de tacos entre Ana, Luis y yo. También: entre todos, ¿cuánto debo? o apruebo. Confirmo antes de guardar.";
}

function materialize(
  phone10: string,
  expense: ParsedExpense,
  previous: BotDraft | null,
  groups: Group[],
  trustAmount: boolean,
): BotDraft {
  const clean = cleanDescription(expense.description);
  const hasOwnDescription = clean.length >= 2;
  const hasOwnAmount = expense.amountCents > 0 && trustAmount;
  const replacesPeople = expense.participants.length > 0;
  const keepPending = !trustAmount && !!previous?.amountCents;
  const sameAmount = previous?.amountCents != null && expense.amountCents === previous.amountCents;
  const description =
    hasOwnDescription && !keepPending
      ? clean
      : !hasOwnAmount || sameAmount || keepPending
        ? (previous?.description ?? (hasOwnDescription ? clean : null))
        : null;
  const amountCents = hasOwnAmount ? expense.amountCents : (previous?.amountCents ?? null);
  const continuation = !hasOwnAmount || (sameAmount && !hasOwnDescription) || keepPending;
  const split = replacesPeople ? fieldsFor(expense) : fieldsForDraft(previous);
  const groupId =
    previous?.groupId && groups.some((group) => group.id === previous.groupId)
      ? previous.groupId
      : groups.length === 1
        ? groups[0].id
        : null;
  return {
    phone10,
    groupId,
    amountCents,
    description,
    participants: replacesPeople ? expense.participants : (previous?.participants ?? []),
    ...split,
    category: continuation && previous?.category ? previous.category : "otro",
    spentOn: continuation && previous?.spentOn ? previous.spentOn : todayMX(),
    updatedAt: new Date().toISOString(),
  };
}

function fieldsFor(expense: ParsedExpense): Pick<BotDraft, "splitMode" | "exactCents" | "percents" | "shareWeights"> {
  if (expense.mode === "exact") {
    return { splitMode: "exact", exactCents: expense.exactCents, percents: undefined, shareWeights: undefined };
  }
  if (expense.mode === "percent") {
    return { splitMode: "percent", exactCents: undefined, percents: expense.percents, shareWeights: undefined };
  }
  if (expense.mode === "shares") {
    return { splitMode: "shares", exactCents: undefined, percents: undefined, shareWeights: expense.shareWeights };
  }
  return { splitMode: "equal", exactCents: undefined, percents: undefined, shareWeights: undefined };
}

function fieldsForDraft(previous: BotDraft | null): Pick<BotDraft, "splitMode" | "exactCents" | "percents" | "shareWeights"> {
  return {
    splitMode: previous?.splitMode ?? "equal",
    exactCents: previous?.exactCents,
    percents: previous?.percents,
    shareWeights: previous?.shareWeights,
  };
}

function instructionOf(draft: BotDraft): SplitInstruction {
  return {
    amountCents: draft.amountCents ?? 0,
    participants: draft.participants,
    mode: draft.splitMode ?? "equal",
    exactCents: draft.exactCents,
    percents: draft.percents,
    shareWeights: draft.shareWeights,
  };
}

type DraftState = "ok" | "incomplete" | "error";

function assess(draft: BotDraft, members: Member[] | null): DraftState {
  if (!draft.amountCents || !draft.description || draft.participants.length === 0 || !draft.groupId || !members) {
    return "incomplete";
  }
  const resolved = resolveSplit(instructionOf(draft), members, draft.phone10);
  return "error" in resolved ? "error" : "ok";
}

async function membersFor(draft: BotDraft, groups: Group[]): Promise<Member[] | null> {
  const groupId = draft.groupId && groups.some((group) => group.id === draft.groupId) ? draft.groupId : null;
  if (!groupId) return null;
  return db().members(groupId);
}

function isSpecific(expense: ParsedExpense): boolean {
  return expense.mode === "exact" || expense.mode === "percent" || expense.mode === "shares";
}

function agrees(ruled: ParsedExpense, modeled: ParsedExpense, members: Member[] | null, phone10: string): boolean {
  if (ruled.mode === "exact" && modeled.mode !== "exact") return false;
  if (ruled.amountCents > 0 && modeled.amountCents > 0 && ruled.amountCents !== modeled.amountCents) return false;
  if (!ruled.exactCents || !members) return true;
  const left = explicitMemberCents(instructionFromExpense(ruled), members, phone10);
  const right = explicitMemberCents(instructionFromExpense(modeled), members, phone10);
  if (!left || !right) return false;
  for (const [id, cents] of left) {
    if (right.get(id) !== cents) return false;
  }
  return true;
}

async function chooseDraft(
  phone10: string,
  ruled: ParsedExpense | null,
  modeled: ParsedExpense | null,
  previous: BotDraft | null,
  groups: Group[],
  trustAmount: boolean,
): Promise<BotDraft | null> {
  if (!ruled && !modeled) return null;
  const sampleMembers = await membersFor(
    materialize(phone10, (modeled ?? ruled) as ParsedExpense, previous, groups, trustAmount),
    groups,
  );
  const modelFirst = !!modeled && isSpecific(modeled) && !(ruled && isSpecific(ruled) && !agrees(ruled, modeled, sampleMembers, phone10));
  const ordered: ParsedExpense[] = [];
  if (modelFirst && modeled) ordered.push(modeled);
  if (ruled && isSpecific(ruled)) ordered.push(ruled);
  if (ruled && !isSpecific(ruled)) ordered.push(ruled);
  if (modeled && !ordered.includes(modeled)) ordered.push(modeled);

  let incomplete: BotDraft | null = null;
  let broken: BotDraft | null = null;
  for (const candidate of ordered) {
    const next = materialize(phone10, candidate, previous, groups, trustAmount);
    const members = await membersFor(next, groups);
    const state = assess(next, members);
    if (state === "ok") return next;
    if (state === "incomplete" && !incomplete) incomplete = next;
    if (state === "error" && !broken) broken = next;
  }
  return incomplete ?? broken;
}

async function confirmDraft(draft: BotDraft, groups: Group[]): Promise<string> {
  if (!draft.groupId) {
    return `¿En qué grupo lo apunto? ${groups.map((group) => group.name).join(", ")}.`;
  }
  if (!draft.amountCents) return "¿De cuánto fue?";
  if (!draft.description) return `Anoto ${formatMXN(draft.amountCents)}. ¿De qué fue el gasto?`;
  if (draft.participants.length === 0) {
    return "Me falta entre quiénes se parte. Dime: entre Ana, Luis y yo, o entre todos.";
  }
  const group = groups.find((item) => item.id === draft.groupId);
  const members = await db().members(draft.groupId);
  const resolved = resolveSplit(instructionOf(draft), members, draft.phone10);
  if ("error" in resolved) return resolved.error;
  return [
    `¿Apunto ${formatMXN(draft.amountCents)} de ${draft.description} en ${group?.name ?? "el grupo"}, pagado por ti?`,
    renderLines(resolved.lines),
    "Responde sí para guardarlo.",
  ].join("\n");
}

async function commitDraft(phone10: string, draft: BotDraft, groups: Group[]): Promise<string> {
  if (!draft.groupId || !draft.amountCents || !draft.description || draft.participants.length === 0) {
    return "Me falta el grupo, el monto o entre quiénes. ¿Me lo repites?";
  }
  const members = await db().members(draft.groupId);
  const actor = members.find((member) => member.phone10 === phone10);
  if (!actor) return "No estás en ese grupo.";
  const resolved = resolveSplit(instructionOf(draft), members, phone10);
  if ("error" in resolved) return resolved.error;
  try {
    await saveExpenseAs(actor, {
      groupId: draft.groupId,
      payerMemberId: actor.id,
      amountCents: draft.amountCents,
      description: draft.description,
      category: draft.category || "otro",
      spentOn: draft.spentOn || todayMX(),
      mode: resolved.mode,
      parts: resolved.parts,
    });
  } catch (error) {
    return error instanceof AppError ? error.message : "No pude guardar el gasto.";
  }
  await db().clearDraft(phone10);
  const group = groups.find((item) => item.id === draft.groupId);
  return [`Quedó apuntado: ${formatMXN(draft.amountCents)} de ${draft.description} en ${group?.name ?? "el grupo"}.`, renderLines(resolved.lines)].join(
    "\n",
  );
}

function renderLines(lines: ResolvedLine[]): string {
  return lines.map((line) => `${line.name}: ${formatMXN(line.amountCents)}`).join("\n");
}

async function balanceReply(phone10: string, groups: Group[]): Promise<string> {
  const lines: string[] = [];
  for (const group of groups) {
    const members = await db().members(group.id);
    const me = members.find((member) => member.phone10 === phone10);
    if (!me) continue;
    const books = await groupBooks(group.id);
    const cents = books.nets.get(me.id) ?? 0;
    if (cents === 0) lines.push(`${group.name}: estás a mano.`);
    else if (cents < 0) lines.push(`${group.name}: debes ${formatMXN(-cents)}.`);
    else lines.push(`${group.name}: te deben ${formatMXN(cents)}.`);
  }
  return lines.join("\n") || "Todavía no hay cuentas.";
}

function matchGroup(groups: Group[], text: string): Group | undefined {
  const folded = fold(text);
  return groups.find((group) => fold(group.name) === folded || fold(group.name).includes(folded) || folded.includes(fold(group.name)));
}

async function readTicket(imageBase64: string): Promise<{ amountCents: number; description: string } | null> {
  const model = aiModel();
  if (!model) return null;
  try {
    const { output } = await generateText({
      model: model as LanguageModel,
      output: Output.object({
        schema: z.object({
          totalPesos: z.number(),
          description: z.string(),
        }),
      }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Lee este ticket de México. Devuelve el total a pagar en pesos (número) y una descripción corta de qué es, en español.",
            },
            { type: "image", image: imageBase64 },
          ],
        },
      ],
    });
    const cents = output ? parsePesos(String(output.totalPesos)) : null;
    if (!output || cents === null || cents <= 0) return null;
    return { amountCents: cents, description: output.description.slice(0, 80) || "ticket" };
  } catch (error) {
    console.error("[bot] no leí el ticket", error);
    return null;
  }
}

const participantSchema = z.object({
  name: z.string(),
  exactPesos: z.number().nullable(),
  percent: z.number().nullable(),
  shares: z.number().nullable(),
});

const modelSchema = z.object({
  action: z.enum(["expense", "balance", "approve", "yes", "no", "chat"]),
  reply: z.string(),
  amountPesos: z.number().nullable(),
  description: z.string().nullable(),
  splitMode: z.enum(["equal", "exact", "percent", "shares"]).nullable(),
  participants: z.array(participantSchema),
});

type ModelOutput = z.infer<typeof modelSchema>;

function pesosToCentsSafe(pesos: number): number | null {
  if (!Number.isFinite(pesos) || pesos < 0) return null;
  return Math.round(pesos * 100);
}

function inferMode(declared: SplitMode | null, hasExact: boolean, hasPercent: boolean, hasShares: boolean): SplitMode {
  if ((declared === "exact" || declared === null || declared === "equal") && hasExact) return "exact";
  if ((declared === "percent" || declared === null || declared === "equal") && hasPercent && !hasExact) return "percent";
  if ((declared === "shares" || declared === null || declared === "equal") && hasShares && !hasExact && !hasPercent) return "shares";
  if (declared === "percent" && hasPercent) return "percent";
  if (declared === "shares" && hasShares) return "shares";
  if (hasExact) return "exact";
  if (hasPercent) return "percent";
  if (hasShares) return "shares";
  return "equal";
}

function expenseFromModel(output: ModelOutput, text: string): ParsedExpense | null {
  const participants: string[] = [];
  const exactCents: Record<string, number> = {};
  const percents: Record<string, number> = {};
  const shareWeights: Record<string, number> = {};
  let hasExact = false;
  let hasPercent = false;
  let hasShares = false;
  for (const person of output.participants) {
    const key = nameKey(person.name);
    if (!key) continue;
    participants.push(key);
    if (person.exactPesos != null) {
      const cents = pesosToCentsSafe(person.exactPesos);
      if (cents !== null) {
        exactCents[key] = cents;
        hasExact = true;
      }
    }
    if (person.percent != null && Number.isFinite(person.percent) && person.percent >= 0) {
      percents[key] = person.percent;
      hasPercent = true;
    }
    if (person.shares != null && Number.isFinite(person.shares) && person.shares >= 0) {
      shareWeights[key] = person.shares;
      hasShares = true;
    }
  }
  const mode = inferMode(output.splitMode, hasExact, hasPercent, hasShares);
  const amountCents = output.amountPesos == null ? 0 : (pesosToCentsSafe(output.amountPesos) ?? 0);
  let description = cleanDescription(output.description);
  if (description && !descriptionIsGrounded(description, text)) description = "";
  if (participants.length === 0 && amountCents <= 0 && description.length < 2) return null;
  return {
    amountCents,
    description,
    participants,
    mode,
    exactCents: mode === "exact" ? exactCents : undefined,
    percents: mode === "percent" ? percents : undefined,
    shareWeights: mode === "shares" ? shareWeights : undefined,
  };
}

async function interpretWithModel(
  text: string,
  groups: Group[],
  phone10: string,
  draft: BotDraft | null,
): Promise<{ action: ModelOutput["action"]; reply: string; expense: ParsedExpense | null } | null> {
  const model = aiModel();
  if (!model) return null;
  const members = (await Promise.all(groups.map((group) => db().members(group.id)))).flat();
  const roster = groups
    .map((group) => {
      const people = members
        .filter((member) => member.groupId === group.id)
        .map((member) =>
          member.phone10 === phone10
            ? `${member.displayName} (quien escribe; en el reparto se llama "yo" y no repitas su nombre)`
            : member.displayName,
        );
      return `${group.name}: ${people.join(", ")}`;
    })
    .join("\n");
  const pending = draft?.amountCents
    ? `Borrador pendiente: ${formatMXN(draft.amountCents)} de "${draft.description ?? ""}", personas: ${
        draft.participants.join(", ") || "(nadie)"
      }, modo: ${draft.splitMode ?? "equal"}. Si este mensaje solo dice entre quiénes, conserva ese monto y ese concepto.`
    : "Borrador pendiente: ninguno.";
  try {
    const { output } = await generateText({
      model: model as LanguageModel,
      output: Output.object({ schema: modelSchema }),
      prompt: [
        "Eres el bot de Cáele, una app mexicana para partir cuentas. Clasificas el mensaje. No guardas nada tú.",
        "Hablas español de México, breve y claro. Nunca inventes un monto ni un concepto que no esté en el mensaje o en el borrador.",
        "Si describe un gasto, action=expense.",
        "description es solo el concepto (tacos, renta de zapatos). Sin montos, sin paréntesis y sin instrucciones de reparto.",
        "splitMode=exact si hay montos por persona. exactPesos va en pesos, no en centavos. Quien se reparte el resto (lo demás, el resto) lleva exactPesos null.",
        "splitMode=percent usa percent (0 a 100, hasta dos decimales) y el resto de los campos null. splitMode=shares usa shares entero (yo el doble = 2).",
        "splitMode=equal si son partes iguales: exactPesos, percent y shares van null.",
        "participants son solo quienes entran al gasto, no todo el grupo, salvo que digan todos, los 3, el grupo, nosotros o entre todos. En ese caso un solo participante con name \"todos\".",
        "La persona que escribe es yo. Si también dice su nombre, no lo pongas dos veces.",
        "Si el mensaje solo corrige entre quiénes y hay borrador, action=expense, amountPesos y description null, y llena participants.",
        "Si pregunta cuánto debe, action=balance. Si aprueba una resolución, action=approve. Si confirma el borrador (sí, simon, ok, cáele), action=yes. Si cancela, action=no.",
        "Si falta el monto y no hay borrador, action=chat y pregunta el monto y el concepto.",
        pending,
        `Grupos y personas:\n${roster}`,
        `Mensaje: ${text}`,
      ].join("\n"),
    });
    if (!output) return null;
    const expense = output.action === "expense" ? expenseFromModel(output, text) : null;
    return { action: output.action, reply: output.reply, expense };
  } catch (error) {
    console.error("[bot] el modelo falló", error);
    return null;
  }
}
