import { describe, expect, it } from "vitest";
import { netBalances, simplifyDebts } from "@/lib/domain/debts";
import { IDS, buildSeed } from "./seed";

function planFor(groupId: string) {
  const db = buildSeed();
  const members = db.members.filter((member) => member.groupId === groupId).map((member) => member.personId);
  const expenses = db.expenses.filter((expense) => expense.groupId === groupId && !expense.deletedAt);
  const shares = db.shares.filter((share) => expenses.some((expense) => expense.id === share.expenseId));
  const payers = db.payers.filter((payer) => expenses.some((expense) => expense.id === payer.expenseId));
  return simplifyDebts(
    netBalances(
      members,
      expenses.map((expense) => ({
        id: expense.id,
        amountCents: expense.amountCents,
        deleted: false,
        payers: payers
          .filter((payer) => payer.expenseId === expense.id)
          .map((payer) => ({ memberId: payer.personId, amountCents: payer.amountCents })),
      })),
      shares.map((share) => ({ expenseId: share.expenseId, memberId: share.personId, amountCents: share.amountCents })),
    ),
  );
}

describe("seed", () => {
  it("leaves every group able to settle", () => {
    for (const groupId of [IDS.oaxaca, IDS.depa]) {
      const plan = planFor(groupId);
      expect(plan.length).toBeGreaterThan(0);
      const db = buildSeed();
      const members = db.members.filter((member) => member.groupId === groupId).map((member) => member.personId);
      const expenses = db.expenses.filter((expense) => expense.groupId === groupId);
      const shares = db.shares.filter((share) => expenses.some((expense) => expense.id === share.expenseId));
      const payers = db.payers.filter((payer) => expenses.some((expense) => expense.id === payer.expenseId));
      const nets = netBalances(
        members,
        expenses.map((expense) => ({
          id: expense.id,
          amountCents: expense.amountCents,
          deleted: false,
          payers: payers
            .filter((payer) => payer.expenseId === expense.id)
            .map((payer) => ({ memberId: payer.personId, amountCents: payer.amountCents })),
        })),
        shares.map((share) => ({ expenseId: share.expenseId, memberId: share.personId, amountCents: share.amountCents })),
      );
      expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
      expect(plan.reduce((acc, transfer) => acc + transfer.amountCents, 0)).toBe(
        [...nets.values()].filter((cents) => cents > 0).reduce((a, b) => a + b, 0),
      );
    }
  });

  it("keeps the Oaxaca story: Vale, Sofi and Luis le deben a Ana", () => {
    expect(planFor(IDS.oaxaca)).toEqual([
      { fromId: IDS.valeP, toId: IDS.anaP, amountCents: 80_800 },
      { fromId: IDS.sofiP, toId: IDS.anaP, amountCents: 27_600 },
      { fromId: IDS.luisP, toId: IDS.anaP, amountCents: 25_800 },
    ]);
  });
});
