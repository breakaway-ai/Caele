import { appUrl } from "@/lib/env";
import { categoryLabel } from "@/lib/domain/categories";
import { formatMXN } from "@/lib/domain/money";
import { simplifyAcross } from "@/lib/domain/debts";
import { computeShares, SplitError, type SplitMode, type SplitPart } from "@/lib/domain/split";
import type { Expense, Group, Member, Profile, Share } from "@/lib/data/types";
import { notifyProactive } from "@/lib/whatsapp/send";
import { invitationNotice } from "@/lib/whatsapp/templates";
import { AppError, db, groupBooks, memberName, namedPlan, requireMember } from "./common";

export type ExpenseInput = {
  groupId: string;
  expenseId?: string;
  payerMemberId: string;
  amountCents: number;
  description: string;
  category: string;
  spentOn: string;
  mode: SplitMode;
  parts: SplitPart[];
};

export async function homeFor(profile: Profile) {
  const groups = await db().groupsForProfile(profile.id);
  const cards = [];
  const across: { key: string; cents: number }[] = [];
  const names = new Map<string, string>();
  for (const group of groups) {
    const books = await groupBooks(group.id);
    const me = books.members.find((member) => member.profileId === profile.id);
    for (const member of books.members) {
      names.set(member.phone10, member.displayName);
      across.push({ key: member.phone10, cents: books.nets.get(member.id) ?? 0 });
    }
    cards.push({
      id: group.id,
      name: group.name,
      emoji: group.emoji,
      yourCents: me ? (books.nets.get(me.id) ?? 0) : 0,
      memberCount: books.members.length,
    });
  }
  const plan = simplifyAcross(across).map((transfer) => ({
    fromPhone: transfer.fromId,
    toPhone: transfer.toId,
    fromName: names.get(transfer.fromId) ?? "Alguien",
    toName: names.get(transfer.toId) ?? "Alguien",
    amountCents: transfer.amountCents,
  }));
  const youOweCents = plan.filter((row) => row.fromPhone === profile.phone10).reduce((acc, row) => acc + row.amountCents, 0);
  const owedToYouCents = plan.filter((row) => row.toPhone === profile.phone10).reduce((acc, row) => acc + row.amountCents, 0);
  return { profile, youOweCents, owedToYouCents, plan, groups: cards };
}

export async function groupDetail(profile: Profile, groupId: string) {
  await requireMember(profile, groupId);
  const books = await groupBooks(groupId);
  const open = await db().openSettlement(groupId);
  const me = books.members.find((member) => member.profileId === profile.id) ?? null;
  const expenses = books.expenses
    .slice()
    .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt))
    .map((expense) => ({
      ...expense,
      payerName: memberName(books.members, expense.payerMemberId),
      yourShareCents: me
        ? (books.shares.find((share) => share.expenseId === expense.id && share.memberId === me.id)?.amountCents ?? 0)
        : 0,
    }));
  return {
    group: books.group,
    members: books.members,
    expenses,
    shares: books.shares,
    balances: books.members.map((member) => ({
      memberId: member.id,
      name: member.displayName,
      phone10: member.phone10,
      hasAccount: !!member.profileId,
      cents: books.nets.get(member.id) ?? 0,
    })),
    plan: namedPlan(books.members, books.plan),
    open,
    yourMemberId: me?.id ?? null,
  };
}

export async function activityFor(profile: Profile) {
  const groups = await db().groupsForProfile(profile.id);
  const items = await db().activityFor(groups.map((group) => group.id), 40);
  return items.map((item) => ({
    ...item,
    groupName: groups.find((group) => group.id === item.groupId)?.name ?? "Grupo",
    emoji: groups.find((group) => group.id === item.groupId)?.emoji ?? "💸",
  }));
}

export async function createGroup(profile: Profile, name: string, emoji: string) {
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 60) throw new AppError("Ponle un nombre de 2 a 60 caracteres.");
  const now = new Date().toISOString();
  const group: Group = {
    id: crypto.randomUUID(),
    name: clean,
    emoji: emoji.trim() || "💸",
    createdBy: profile.id,
    createdAt: now,
  };
  await db().insertGroup(group, {
    id: crypto.randomUUID(),
    groupId: group.id,
    profileId: profile.id,
    displayName: profile.displayName,
    phone10: profile.phone10,
    role: "owner",
    createdAt: now,
  });
  await db().insertActivity({
    id: crypto.randomUUID(),
    groupId: group.id,
    actorMemberId: null,
    kind: "group",
    summary: `${profile.displayName} abrió el grupo`,
    createdAt: now,
  });
  return group.id;
}

export async function addMember(profile: Profile, groupId: string, displayName: string, phone10: string) {
  await requireMember(profile, groupId);
  const name = displayName.trim();
  if (name.length < 2) throw new AppError("Falta el nombre.");
  const existing = await db().profileByPhone(phone10);
  const now = new Date().toISOString();
  await db().insertMember({
    id: crypto.randomUUID(),
    groupId,
    profileId: existing?.id ?? null,
    displayName: existing?.displayName ?? name,
    phone10,
    role: "member",
    createdAt: now,
  });
  const group = await db().group(groupId);
  await db().insertActivity({
    id: crypto.randomUUID(),
    groupId,
    actorMemberId: null,
    kind: "member",
    summary: `${name} se unió a ${group?.name ?? "el grupo"}`,
    createdAt: now,
  });
  if (phone10 !== profile.phone10 && group) {
    await notifyProactive(
      phone10,
      invitationNotice({
        inviterName: profile.displayName,
        groupName: group.name,
        link: `${appUrl()}/app/g/${groupId}`,
      }),
    );
  }
}

export async function saveExpense(profile: Profile, input: ExpenseInput) {
  const me = await requireMember(profile, input.groupId);
  return saveExpenseAs(me, input);
}

/** Used by the web app and by the WhatsApp bot, including friends without an account. */
export async function saveExpenseAs(me: Member, input: ExpenseInput) {
  if (await db().openSettlement(input.groupId)) {
    throw new AppError("Hay una resolución abierta. Cancélala o termínala antes de mover gastos.");
  }
  const members = await db().members(input.groupId);
  if (!members.some((member) => member.id === input.payerMemberId)) {
    throw new AppError("Quien pagó tiene que estar en el grupo.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.spentOn)) throw new AppError("La fecha no es válida.");
  const description = input.description.trim();
  if (description.length < 2 || description.length > 80) {
    throw new AppError("La descripción va de 2 a 80 caracteres.");
  }
  if (input.amountCents > 100_000_000) throw new AppError("El monto máximo es $1,000,000.");
  let computed;
  try {
    computed = computeShares(input.amountCents, input.mode, input.parts);
  } catch (error) {
    throw new AppError(error instanceof SplitError ? error.message : "No se pudo dividir el gasto.");
  }
  for (const share of computed) {
    if (!members.some((member) => member.id === share.memberId)) {
      throw new AppError("Hay alguien en la división que no está en el grupo.");
    }
  }
  const now = new Date().toISOString();
  const shares: Share[] = computed.map((share) => ({
    id: crypto.randomUUID(),
    expenseId: input.expenseId ?? "",
    memberId: share.memberId,
    amountCents: share.amountCents,
    exactCents: share.exactCents,
    percentBps: share.percentBps,
    shareUnits: share.shareUnits,
  }));
  const payer = memberName(members, input.payerMemberId);
  if (input.expenseId) {
    const current = await db().expense(input.expenseId);
    if (!current || current.groupId !== input.groupId || current.deletedAt) throw new AppError("No encontramos el gasto.");
    shares.forEach((share) => {
      share.expenseId = current.id;
    });
    const expense: Expense = {
      ...current,
      payerMemberId: input.payerMemberId,
      amountCents: input.amountCents,
      description,
      category: input.category,
      spentOn: input.spentOn,
      splitMode: input.mode,
      updatedAt: now,
    };
    await db().replaceExpense(expense, shares, {
      id: crypto.randomUUID(),
      groupId: input.groupId,
      actorMemberId: me.id,
      kind: "expense_edit",
      summary: `${me.displayName} corrigió ${description} (${formatMXN(input.amountCents)})`,
      createdAt: now,
    });
    return current.id;
  }
  const id = crypto.randomUUID();
  shares.forEach((share) => {
    share.expenseId = id;
  });
  await db().insertExpense(
    {
      id,
      groupId: input.groupId,
      payerMemberId: input.payerMemberId,
      amountCents: input.amountCents,
      description,
      category: input.category,
      spentOn: input.spentOn,
      splitMode: input.mode,
      createdBy: me.profileId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    shares,
    {
      id: crypto.randomUUID(),
      groupId: input.groupId,
      actorMemberId: me.id,
      kind: "expense",
      summary: `${payer} pagó ${formatMXN(input.amountCents)} de ${description} · ${categoryLabel(input.category)}`,
      createdAt: now,
    },
  );
  return id;
}

export async function removeExpense(profile: Profile, expenseId: string) {
  const expense = await db().expense(expenseId);
  if (!expense || expense.deletedAt) throw new AppError("No encontramos el gasto.");
  const me = await requireMember(profile, expense.groupId);
  if (await db().openSettlement(expense.groupId)) {
    throw new AppError("Hay una resolución abierta. Cancélala antes de borrar gastos.");
  }
  const now = new Date().toISOString();
  await db().softDeleteExpense(expenseId, {
    id: crypto.randomUUID(),
    groupId: expense.groupId,
    actorMemberId: me.id,
    kind: "expense_delete",
    summary: `${me.displayName} borró ${expense.description}`,
    createdAt: now,
  });
  return expense.groupId;
}
