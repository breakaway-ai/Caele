export type ExpenseForNet = {
  id: string;
  /** Single payer. Ignored when `payers` is present. */
  payerMemberId?: string;
  /** Several people covered the bill. Amounts are centavos and should sum to `amountCents`. */
  payers?: { memberId: string; amountCents: number }[];
  amountCents: number;
  deleted: boolean;
};

export type ShareForNet = {
  expenseId: string;
  memberId: string;
  amountCents: number;
};

export type PaidTransfer = {
  debtorMemberId: string;
  creditorMemberId: string;
  amountCents: number;
};

export type SimplifiedTransfer = {
  fromId: string;
  toId: string;
  amountCents: number;
};

export function payersOf(expense: ExpenseForNet): { memberId: string; amountCents: number }[] {
  if (expense.payers && expense.payers.length > 0) return expense.payers;
  if (expense.payerMemberId) return [{ memberId: expense.payerMemberId, amountCents: expense.amountCents }];
  return [];
}

/**
 * Net position per person, in centavos.
 * Positive: the group owes them. Negative: they owe the group.
 * Paid settlements are applied so a resolved debt does not come back.
 */
export function netBalances(
  memberIds: string[],
  expenses: ExpenseForNet[],
  shares: ShareForNet[],
  paid: PaidTransfer[] = [],
): Map<string, number> {
  const nets = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const sharesByExpense = new Map<string, ShareForNet[]>();
  for (const share of shares) {
    const list = sharesByExpense.get(share.expenseId) ?? [];
    list.push(share);
    sharesByExpense.set(share.expenseId, list);
  }
  for (const expense of expenses) {
    if (expense.deleted) continue;
    for (const payer of payersOf(expense)) {
      if (!nets.has(payer.memberId)) nets.set(payer.memberId, 0);
      nets.set(payer.memberId, (nets.get(payer.memberId) ?? 0) + payer.amountCents);
    }
    for (const share of sharesByExpense.get(expense.id) ?? []) {
      if (!nets.has(share.memberId)) nets.set(share.memberId, 0);
      nets.set(share.memberId, (nets.get(share.memberId) ?? 0) - share.amountCents);
    }
  }
  for (const transfer of paid) {
    nets.set(transfer.debtorMemberId, (nets.get(transfer.debtorMemberId) ?? 0) + transfer.amountCents);
    nets.set(transfer.creditorMemberId, (nets.get(transfer.creditorMemberId) ?? 0) - transfer.amountCents);
  }
  return nets;
}

/**
 * Minimum number of transfers that settle every net.
 * Greedy match of the largest debtor with the largest creditor.
 * Member ids break ties so the same balances always produce the same plan.
 */
export function simplifyDebts(nets: Map<string, number>): SimplifiedTransfer[] {
  const creditors = [...nets.entries()]
    .filter(([, cents]) => cents > 0)
    .map(([id, cents]) => ({ id, cents }))
    .sort((a, b) => b.cents - a.cents || a.id.localeCompare(b.id));
  const debtors = [...nets.entries()]
    .filter(([, cents]) => cents < 0)
    .map(([id, cents]) => ({ id, cents: -cents }))
    .sort((a, b) => b.cents - a.cents || a.id.localeCompare(b.id));

  const transfers: SimplifiedTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].cents, creditors[j].cents);
    if (amount > 0) {
      transfers.push({ fromId: debtors[i].id, toId: creditors[j].id, amountCents: amount });
    }
    debtors[i].cents -= amount;
    creditors[j].cents -= amount;
    if (debtors[i].cents === 0) i += 1;
    if (creditors[j].cents === 0) j += 1;
  }
  return transfers;
}

/** Sums nets that share a key (one person, across groups) and simplifies once. */
export function simplifyAcross(rows: { key: string; cents: number }[]): SimplifiedTransfer[] {
  const nets = new Map<string, number>();
  for (const row of rows) nets.set(row.key, (nets.get(row.key) ?? 0) + row.cents);
  return simplifyDebts(nets);
}
