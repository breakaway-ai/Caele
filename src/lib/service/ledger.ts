import type { Expense, Payer, Payment, Share } from "@/lib/data/types";
import { netBalances, simplifyDebts, type SimplifiedTransfer } from "@/lib/domain/debts";
import { pairwiseDebts } from "@/lib/domain/pairwise";

export function ledger(input: {
  partyIds: string[];
  expenses: Expense[];
  payers: Payer[];
  shares: Share[];
  payments: Payment[];
  simplify: boolean;
}): { nets: Map<string, number>; plan: SimplifiedTransfer[] } {
  const active = input.expenses.filter((expense) => !expense.deletedAt);
  const activeIds = new Set(active.map((expense) => expense.id));
  const expenses = active.map((expense) => ({
    id: expense.id,
    amountCents: expense.amountCents,
    deleted: false,
    payers: input.payers
      .filter((payer) => payer.expenseId === expense.id)
      .map((payer) => ({ memberId: payer.personId, amountCents: payer.amountCents })),
  }));
  const shares = input.shares
    .filter((share) => activeIds.has(share.expenseId))
    .map((share) => ({ expenseId: share.expenseId, memberId: share.personId, amountCents: share.amountCents }));
  const paid = input.payments
    .filter((payment) => payment.status === "paid")
    .map((payment) => ({
      debtorMemberId: payment.debtorPersonId,
      creditorMemberId: payment.creditorPersonId,
      amountCents: payment.amountCents,
    }));
  const nets = netBalances(input.partyIds, expenses, shares, paid);
  const plan = input.simplify ? simplifyDebts(nets) : pairwiseDebts(expenses, shares, paid);
  return { nets, plan };
}

export function edgeAmount(plan: SimplifiedTransfer[], fromId: string, toId: string): number {
  return plan.find((transfer) => transfer.fromId === fromId && transfer.toId === toId)?.amountCents ?? 0;
}
