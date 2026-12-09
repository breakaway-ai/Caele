import { netBalances, payersOf, simplifyDebts, type ExpenseForNet, type PaidTransfer, type ShareForNet, type SimplifiedTransfer } from "./debts";

function addEdge(edges: Map<string, number>, fromId: string, toId: string, cents: number) {
  if (fromId === toId || cents <= 0) return;
  const forward = `${fromId}\t${toId}`;
  const back = `${toId}\t${fromId}`;
  const opposite = edges.get(back) ?? 0;
  if (opposite > 0) {
    const used = Math.min(opposite, cents);
    const left = opposite - used;
    if (left === 0) edges.delete(back);
    else edges.set(back, left);
    cents -= used;
  }
  if (cents > 0) edges.set(forward, (edges.get(forward) ?? 0) + cents);
}

/**
 * Who owes whom, bill by bill, after payments.
 * Each expense is settled on its own (so a payer is owed by the people on that bill),
 * then cash and CoDi payments reduce those edges. This is the plan when "simplificar deudas" is off.
 */
export function pairwiseDebts(
  expenses: ExpenseForNet[],
  shares: ShareForNet[],
  payments: PaidTransfer[] = [],
): SimplifiedTransfer[] {
  const edges = new Map<string, number>();
  for (const expense of expenses) {
    if (expense.deleted) continue;
    const expShares = shares.filter((share) => share.expenseId === expense.id);
    const ids = [
      ...new Set([...payersOf(expense).map((payer) => payer.memberId), ...expShares.map((share) => share.memberId)]),
    ];
    for (const transfer of simplifyDebts(netBalances(ids, [expense], expShares))) {
      addEdge(edges, transfer.fromId, transfer.toId, transfer.amountCents);
    }
  }
  for (const payment of payments) {
    addEdge(edges, payment.creditorMemberId, payment.debtorMemberId, payment.amountCents);
  }
  return [...edges.entries()]
    .map(([key, amountCents]) => {
      const [fromId, toId] = key.split("\t");
      return { fromId, toId, amountCents };
    })
    .filter((transfer) => transfer.amountCents > 0)
    .sort((a, b) => b.amountCents - a.amountCents || a.fromId.localeCompare(b.fromId) || a.toId.localeCompare(b.toId));
}

export type { SimplifiedTransfer };
