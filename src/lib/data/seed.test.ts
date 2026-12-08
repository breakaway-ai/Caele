import { describe, expect, it } from "vitest";
import { netBalances, simplifyDebts } from "@/lib/domain/debts";
import { IDS, buildSeed } from "./seed";

function planFor(groupId: string) {
  const db = buildSeed();
  const members = db.members.filter((member) => member.groupId === groupId).map((member) => member.id);
  const expenses = db.expenses.filter((expense) => expense.groupId === groupId);
  const shares = db.shares.filter((share) => expenses.some((expense) => expense.id === share.expenseId));
  return simplifyDebts(
    netBalances(
      members,
      expenses.map((expense) => ({ ...expense, deleted: false })),
      shares,
    ),
  );
}

describe("seed", () => {
  it("leaves every group able to settle in a handful of transfers", () => {
    const db = buildSeed();
    for (const groupId of [IDS.oaxaca, IDS.depa]) {
      const members = db.members.filter((m) => m.groupId === groupId).map((m) => m.id);
      const expenses = db.expenses.filter((e) => e.groupId === groupId);
      const shares = db.shares.filter((s) => expenses.some((e) => e.id === s.expenseId));
      const nets = netBalances(
        members,
        expenses.map((e) => ({ ...e, deleted: false })),
        shares,
      );
      expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
      const plan = simplifyDebts(nets);
      expect(plan.length).toBeGreaterThan(0);
      expect(plan.reduce((acc, t) => acc + t.amountCents, 0)).toBe(
        [...nets.values()].filter((c) => c > 0).reduce((a, b) => a + b, 0),
      );
    }
  });

  it("matches the Oaxaca story on the landing page", () => {
    expect(planFor(IDS.oaxaca)).toEqual([
      { fromId: IDS.valeOax, toId: IDS.anaOax, amountCents: 80_800 },
      { fromId: IDS.sofiOax, toId: IDS.anaOax, amountCents: 27_600 },
      { fromId: IDS.luisOax, toId: IDS.anaOax, amountCents: 25_800 },
    ]);
  });
});
