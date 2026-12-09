import { describe, expect, it } from "vitest";
import { netBalances, simplifyAcross, simplifyDebts } from "./debts";

const members = ["marco", "ana", "luis", "sofi"];

describe("netBalances", () => {
  it("nets what each person paid against their share", () => {
    const nets = netBalances(
      members,
      [
        { id: "tacos", payerMemberId: "marco", amountCents: 45000, deleted: false },
        { id: "cabana", payerMemberId: "ana", amountCents: 240000, deleted: false },
      ],
      [
        { expenseId: "tacos", memberId: "marco", amountCents: 15000 },
        { expenseId: "tacos", memberId: "ana", amountCents: 15000 },
        { expenseId: "tacos", memberId: "luis", amountCents: 15000 },
        { expenseId: "cabana", memberId: "marco", amountCents: 60000 },
        { expenseId: "cabana", memberId: "ana", amountCents: 60000 },
        { expenseId: "cabana", memberId: "luis", amountCents: 60000 },
        { expenseId: "cabana", memberId: "sofi", amountCents: 60000 },
      ],
    );
    expect(nets.get("marco")).toBe(45000 - 15000 - 60000);
    expect(nets.get("ana")).toBe(240000 - 15000 - 60000);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("credits every payer on a shared bill", () => {
    const nets = netBalances(
      ["vale", "ana", "luis"],
      [
        {
          id: "cena",
          amountCents: 900,
          deleted: false,
          payers: [
            { memberId: "vale", amountCents: 600 },
            { memberId: "ana", amountCents: 300 },
          ],
        },
      ],
      [
        { expenseId: "cena", memberId: "vale", amountCents: 300 },
        { expenseId: "cena", memberId: "ana", amountCents: 300 },
        { expenseId: "cena", memberId: "luis", amountCents: 300 },
      ],
    );
    expect(nets.get("vale")).toBe(300);
    expect(nets.get("ana")).toBe(0);
    expect(nets.get("luis")).toBe(-300);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("ignores deleted expenses and subtracts payments already made", () => {
    const nets = netBalances(
      ["marco", "ana"],
      [
        { id: "renta", payerMemberId: "ana", amountCents: 900000, deleted: false },
        { id: "viejo", payerMemberId: "marco", amountCents: 100, deleted: true },
      ],
      [
        { expenseId: "renta", memberId: "marco", amountCents: 500000 },
        { expenseId: "renta", memberId: "ana", amountCents: 400000 },
        { expenseId: "viejo", memberId: "ana", amountCents: 100 },
      ],
      [{ debtorMemberId: "marco", creditorMemberId: "ana", amountCents: 100000 }],
    );
    expect(nets.get("marco")).toBe(-500000 + 100000);
    expect(nets.get("ana")).toBe(500000 - 100000);
  });
});

describe("simplifyDebts", () => {
  it("uses the fewest transfers and is stable", () => {
    const nets = new Map([
      ["ana", 134200],
      ["marco", -80800],
      ["sofi", -27600],
      ["luis", -25800],
    ]);
    const plan = simplifyDebts(nets);
    expect(plan).toEqual([
      { fromId: "marco", toId: "ana", amountCents: 80800 },
      { fromId: "sofi", toId: "ana", amountCents: 27600 },
      { fromId: "luis", toId: "ana", amountCents: 25800 },
    ]);
    expect(simplifyDebts(nets)).toEqual(plan);
  });

  it("settles a cycle of three into two transfers", () => {
    const plan = simplifyDebts(
      new Map([
        ["a", 100],
        ["b", -40],
        ["c", -60],
      ]),
    );
    expect(plan).toHaveLength(2);
    expect(plan.reduce((acc, t) => acc + t.amountCents, 0)).toBe(100);
  });

  it("returns nothing when everyone is even", () => {
    expect(simplifyDebts(new Map([["a", 0], ["b", 0]]))).toEqual([]);
  });
});

describe("simplifyAcross", () => {
  it("nets the same person across groups before simplifying", () => {
    const plan = simplifyAcross([
      { key: "marco", cents: -100 },
      { key: "ana", cents: 100 },
      { key: "marco", cents: 40 },
      { key: "ana", cents: -40 },
    ]);
    expect(plan).toEqual([{ fromId: "marco", toId: "ana", amountCents: 60 }]);
  });
});
