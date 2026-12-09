import type { Expense, Payer, Profile, Share } from "@/lib/data/types";
import { categoryLabel } from "@/lib/domain/categories";
import { formatMXN } from "@/lib/domain/money";
import { computeShares, type SplitMode, type SplitPart } from "@/lib/domain/split";
import { AppError, db, requireGroupAccess } from "./common";
import { loadPerson } from "./people";

export type ExpenseInput = {
  groupId: string | null;
  amountCents: number;
  description: string;
  category: string;
  spentOn: string;
  notes: string | null;
  splitMode: SplitMode;
  payers: { personId: string; amountCents: number }[];
  parts: SplitPart[];
  receipt?: { bytes: Uint8Array; contentType: string } | null;
};

export type SavedExpense = Expense & { activityId: string };

export async function saveExpense(profile: Profile, input: ExpenseInput, expenseId?: string): Promise<SavedExpense> {
  const me = await loadPerson(profile);
  const allowed = await allowedPeople(profile, me.id, input.groupId);
  const description = input.description.trim();
  if (description.length < 2) throw new AppError("Describe el gasto.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.spentOn)) throw new AppError("La fecha no es válida.");
  if (input.payers.length === 0) throw new AppError("Elige quién pagó.");
  const payerSum = input.payers.reduce((acc, payer) => acc + payer.amountCents, 0);
  if (payerSum !== input.amountCents) throw new AppError("Lo que pagó cada persona tiene que sumar el total.");
  for (const payer of input.payers) {
    if (!allowed.has(payer.personId)) throw new AppError("Alguien que pagó no está en este gasto.");
  }
  for (const part of input.parts) {
    if (!allowed.has(part.memberId)) throw new AppError("Alguien de la división no está en este gasto.");
  }
  const computed = computeShares(input.amountCents, input.splitMode, input.parts);
  const now = new Date().toISOString();
  const people = [...new Set([...input.payers.map((payer) => payer.personId), ...computed.map((share) => share.memberId)])];
  const existing = expenseId ? await db().expense(expenseId) : null;
  if (expenseId && (!existing || existing.deletedAt)) throw new AppError("No encontramos el gasto.");
  if (existing && existing.groupId !== input.groupId) throw new AppError("Ese gasto es de otro grupo.");

  let receiptPath = existing?.receiptPath ?? null;
  const id = existing?.id ?? crypto.randomUUID();
  if (input.receipt) {
    if (!input.receipt.contentType.startsWith("image/")) throw new AppError("El recibo tiene que ser una imagen.");
    if (input.receipt.bytes.byteLength > 4_000_000) throw new AppError("La foto pesa más de 4 MB.");
    receiptPath = await db().saveReceipt(id, input.receipt.bytes, input.receipt.contentType);
  }

  const expense: Expense = {
    id,
    groupId: input.groupId,
    amountCents: input.amountCents,
    description: description.slice(0, 80),
    category: input.category,
    spentOn: input.spentOn,
    notes: input.notes?.trim() ? input.notes.trim().slice(0, 400) : null,
    receiptPath,
    splitMode: input.splitMode,
    createdBy: profile.id,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    deletedAt: null,
  };
  const payers: Payer[] = input.payers.map((payer) => ({
    expenseId: id,
    personId: payer.personId,
    amountCents: payer.amountCents,
  }));
  const shares: Share[] = computed.map((share) => ({
    id: crypto.randomUUID(),
    expenseId: id,
    personId: share.memberId,
    amountCents: share.amountCents,
    exactCents: share.exactCents,
    percentBps: share.percentBps,
    shareUnits: share.shareUnits,
  }));
  const names = await db().people(input.payers.map((payer) => payer.personId));
  const who = names.map((person) => person.displayName).join(" y ") || "Alguien";
  const summary = `${who} pagó ${formatMXN(input.amountCents)} de ${expense.description} · ${categoryLabel(expense.category)}`;
  const activity = {
    id: crypto.randomUUID(),
    groupId: input.groupId,
    actorPersonId: me.id,
    kind: existing ? "expense_edit" : "expense",
    summary: existing ? `${me.displayName} editó ${expense.description}` : summary,
    visiblePersonIds: people,
    createdAt: now,
  };
  if (existing) await db().replaceExpense(expense, payers, shares, activity);
  else await db().insertExpense(expense, payers, shares, activity);
  return { ...expense, activityId: activity.id };
}

export async function removeExpense(profile: Profile, expenseId: string) {
  const expense = await db().expense(expenseId);
  if (!expense || expense.deletedAt) throw new AppError("No encontramos el gasto.");
  const me = await loadPerson(profile);
  const [shares, payers, group] = await Promise.all([
    db().sharesFor([expense.id]),
    db().payersFor([expense.id]),
    expense.groupId ? db().group(expense.groupId) : Promise.resolve(null),
  ]);
  await allowedPeople(profile, me.id, expense.groupId);
  const isPayer = payers.some((payer) => payer.personId === me.id);
  const isCreator = expense.groupId ? group?.createdBy === profile.id : expense.createdBy === profile.id;
  if (!isPayer && !isCreator) throw new AppError("Solo quien pagó o quien creó el grupo puede borrarlo.");
  const now = new Date().toISOString();
  await db().softDeleteExpense(expense.id, {
    id: crypto.randomUUID(),
    groupId: expense.groupId,
    actorPersonId: me.id,
    kind: "expense_delete",
    summary: `${me.displayName} borró ${expense.description}`,
    visiblePersonIds: [...new Set([me.id, ...shares.map((share) => share.personId), ...payers.map((payer) => payer.personId)])],
    createdAt: now,
  });
}

async function allowedPeople(profile: Profile, personId: string, groupId: string | null) {
  if (groupId) {
    const { group } = await requireGroupAccess(profile, groupId);
    const members = await db().members(group.id);
    return new Set(members.map((member) => member.personId));
  }
  const friends = await db().friendships(profile.id);
  return new Set([personId, ...friends.map((row) => row.personId)]);
}
