import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import { aiModel } from "@/lib/env";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import { classifyUtterance, type ParsedExpense } from "@/lib/domain/parse-expense";
import { todayMX } from "@/lib/domain/time";
import type { BotDraft, Group, Member } from "@/lib/data/types";
import { notify } from "@/lib/whatsapp/send";
import { AppError, db, groupBooks } from "./common";
import { saveExpenseAs } from "./groups";
import { approveByPhone } from "./settlements";

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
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

  if (draft?.amountCents && draft.participants.length === 0) {
    const entre = fold(text).match(/^entre\s+(.+)$/);
    if (entre) {
      draft = { ...draft, participants: splitNames(entre[1]), updatedAt: new Date().toISOString() };
      await db().saveDraft(draft);
      return confirmDraft(draft, groups);
    }
  }

  if (draft && !draft.groupId && groups.length > 1) {
    const group = matchGroup(groups, text);
    if (group) {
      draft = { ...draft, groupId: group.id, updatedAt: new Date().toISOString() };
      await db().saveDraft(draft);
      if (draft.participants.length === 0) return "Va. ¿Entre quiénes lo partimos?";
      return confirmDraft(draft, groups);
    }
  }

  if (intent.type === "yes" && draft?.amountCents && draft.description && draft.participants.length > 0) {
    return commitDraft(input.phone10, draft, groups);
  }
  if (intent.type === "no" && draft) {
    await db().clearDraft(input.phone10);
    return "Listo, no guardé nada.";
  }
  if (intent.type === "balance") return balanceReply(input.phone10, groups);
  if (intent.type === "approve") return approveByPhone(input.phone10);
  if (intent.type === "expense") {
    const next = draftFromExpense(input.phone10, intent.expense, groups);
    await db().saveDraft(next);
    return confirmDraft(next, groups);
  }

  const interpreted = await interpretWithModel(text, groups.map((group) => group.name));
  if (interpreted?.action === "expense" && interpreted.amountCents && interpreted.description) {
    const next = draftFromExpense(
      input.phone10,
      { amountCents: interpreted.amountCents, description: interpreted.description, participants: interpreted.participants },
      groups,
    );
    await db().saveDraft(next);
    return confirmDraft(next, groups);
  }
  if (interpreted?.action === "balance") return balanceReply(input.phone10, groups);
  if (interpreted?.action === "approve") return approveByPhone(input.phone10);
  if (interpreted?.action === "yes" && draft) return commitDraft(input.phone10, draft, groups);
  if (interpreted?.action === "no" && draft) {
    await db().clearDraft(input.phone10);
    return "Listo, no guardé nada.";
  }
  if (interpreted?.action === "chat" && interpreted.reply) return interpreted.reply;

  return "Puedo anotar un gasto si me dices, por ejemplo: pagué 450 de tacos entre Ana, Luis y yo. También: ¿cuánto debo? o apruebo, si hay una resolución esperándote. Confirmo antes de guardar.";
}

function splitNames(raw: string): string[] {
  return raw
    .split(/\s+y\s+|,|\s+con\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (part === "mi" || part === "conmigo" ? "yo" : part));
}

function draftFromExpense(phone10: string, expense: ParsedExpense, groups: Group[]): BotDraft {
  return {
    phone10,
    groupId: groups.length === 1 ? groups[0].id : null,
    amountCents: expense.amountCents,
    description: expense.description,
    participants: expense.participants,
    category: "otro",
    spentOn: todayMX(),
    updatedAt: new Date().toISOString(),
  };
}

async function confirmDraft(draft: BotDraft, groups: Group[]): Promise<string> {
  if (!draft.groupId) {
    return `¿En qué grupo lo apunto? ${groups.map((group) => group.name).join(", ")}.`;
  }
  if (!draft.amountCents || !draft.description || draft.participants.length === 0) {
    return "Me falta entre quiénes se parte. Dime: entre Ana, Luis y yo.";
  }
  const group = groups.find((item) => item.id === draft.groupId);
  const members = await db().members(draft.groupId);
  const matched = matchParticipants(draft.participants, members, draft.phone10);
  if (matched.error) return matched.error;
  const names = matched.ids.map((id) => members.find((member) => member.id === id)?.displayName).join(", ");
  return `¿Apunto ${formatMXN(draft.amountCents)} de ${draft.description} en ${group?.name ?? "el grupo"}, pagado por ti, entre ${names}? Responde sí para guardarlo.`;
}

async function commitDraft(phone10: string, draft: BotDraft, groups: Group[]): Promise<string> {
  if (!draft.groupId || !draft.amountCents || !draft.description) {
    return "Me falta el grupo o el monto. ¿Me lo repites?";
  }
  const members = await db().members(draft.groupId);
  const actor = members.find((member) => member.phone10 === phone10);
  if (!actor) return "No estás en ese grupo.";
  const matched = matchParticipants(draft.participants, members, phone10);
  if (matched.error) return matched.error;
  try {
    await saveExpenseAs(actor, {
      groupId: draft.groupId,
      payerMemberId: actor.id,
      amountCents: draft.amountCents,
      description: draft.description,
      category: draft.category || "otro",
      spentOn: draft.spentOn || todayMX(),
      mode: "equal",
      parts: matched.ids.map((memberId) => ({ memberId })),
    });
  } catch (error) {
    return error instanceof AppError ? error.message : "No pude guardar el gasto.";
  }
  await db().clearDraft(phone10);
  const group = groups.find((item) => item.id === draft.groupId);
  return `Quedó apuntado: ${formatMXN(draft.amountCents)} de ${draft.description} en ${group?.name ?? "el grupo"}, partido en partes iguales.`;
}

function matchParticipants(participants: string[], members: Member[], phone10: string): { ids: string[]; error?: string } {
  const ids: string[] = [];
  for (const raw of participants) {
    const name = fold(raw);
    if (name === "yo" || name === "mi") {
      const me = members.find((member) => member.phone10 === phone10);
      if (!me) return { ids: [], error: "No estás en ese grupo." };
      ids.push(me.id);
      continue;
    }
    const hits = members.filter((member) => {
      const full = fold(member.displayName);
      const first = full.split(" ")[0];
      return full === name || first === name || full.includes(name);
    });
    if (hits.length !== 1) {
      return {
        ids: [],
        error: `No ubico a "${raw}". En el grupo están: ${members.map((member) => member.displayName).join(", ")}.`,
      };
    }
    ids.push(hits[0].id);
  }
  const unique = [...new Set(ids)];
  if (unique.length === 0) return { ids: [], error: "Dime entre quiénes se parte." };
  return { ids: unique };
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

async function interpretWithModel(text: string, groupNames: string[]) {
  const model = aiModel();
  if (!model) return null;
  try {
    const { output } = await generateText({
      model: model as LanguageModel,
      output: Output.object({
        schema: z.object({
          action: z.enum(["expense", "balance", "approve", "yes", "no", "chat"]),
          reply: z.string(),
          amountPesos: z.number().nullable(),
          description: z.string().nullable(),
          participants: z.array(z.string()),
        }),
      }),
      prompt: [
        "Eres el bot de Cáele, una app mexicana para partir cuentas. Hablas español de México, breve y claro.",
        "No guardas nada tú: solo clasificas. Si la persona describe un gasto, action=expense y llena monto, descripción y participantes (incluye 'yo' si se incluye).",
        "Nunca inventes un monto. Si falta, action=chat y pregunta.",
        "Si pregunta cuánto debe, action=balance. Si quiere aprobar una resolución, action=approve.",
        "Si dice que sí a un borrador, action=yes. Si cancela, action=no.",
        `Grupos: ${groupNames.join(", ")}.`,
        `Mensaje: ${text}`,
      ].join("\n"),
    });
    if (!output) return null;
    const amountCents = output.amountPesos === null ? null : parsePesos(String(output.amountPesos));
    return {
      action: output.action,
      reply: output.reply,
      amountCents,
      description: output.description,
      participants: output.participants.map(fold),
    };
  } catch (error) {
    console.error("[bot] el modelo falló", error);
    return null;
  }
}
