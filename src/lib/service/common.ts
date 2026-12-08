import { getRepo } from "@/lib/data";
import type { Member, Profile } from "@/lib/data/types";
import { netBalances, simplifyDebts, type SimplifiedTransfer } from "@/lib/domain/debts";

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export function db() {
  return getRepo();
}

export async function requireMember(profile: Profile, groupId: string): Promise<Member> {
  const members = await db().members(groupId);
  const me = members.find((member) => member.profileId === profile.id);
  if (!me) throw new AppError("No estás en este grupo.");
  return me;
}

export async function groupBooks(groupId: string) {
  const group = await db().group(groupId);
  if (!group) throw new AppError("No encontramos el grupo.");
  const members = await db().members(groupId);
  const expenses = await db().expenses(groupId);
  const shares = await db().sharesFor(expenses.map((expense) => expense.id));
  const paid = (await db().transfersForGroups([groupId])).filter((transfer) => transfer.status === "paid");
  const nets = netBalances(
    members.map((member) => member.id),
    expenses.map((expense) => ({
      id: expense.id,
      payerMemberId: expense.payerMemberId,
      amountCents: expense.amountCents,
      deleted: false,
    })),
    shares.map((share) => ({
      expenseId: share.expenseId,
      memberId: share.memberId,
      amountCents: share.amountCents,
    })),
    paid.map((transfer) => ({
      debtorMemberId: transfer.debtorMemberId,
      creditorMemberId: transfer.creditorMemberId,
      amountCents: transfer.amountCents,
    })),
  );
  return { group, members, expenses, shares, nets, plan: simplifyDebts(nets) };
}

export function memberName(members: Member[], id: string): string {
  return members.find((member) => member.id === id)?.displayName ?? "Alguien";
}

export function namedPlan(members: Member[], plan: SimplifiedTransfer[]) {
  return plan.map((transfer) => ({
    ...transfer,
    fromName: memberName(members, transfer.fromId),
    toName: memberName(members, transfer.toId),
  }));
}
