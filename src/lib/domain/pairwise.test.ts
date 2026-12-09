import { describe, expect, it } from "vitest";
import { netBalances } from "./debts";
import { pairwiseDebts } from "./pairwise";

describe("pairwiseDebts", () => {
  it("keeps each bill's payer instead of folding everyone into one creditor", () => {
    const expenses = [
      { id: "tacos", payerMemberId: "vale", amountCents: 300, deleted: false },
      { id: "taxi", payerMemberId: "ana", amountCents: 300, deleted: false },
    ];
    const shares = [
      { expenseId: "tacos", memberId: "vale", amountCents: 100 },
      { expenseId: "tacos", memberId: "ana", amountCents: 100 },
      { expenseId: "tacos", memberId: "luis", amountCents: 100 },
      { expenseId: "taxi", memberId: "vale", amountCents: 100 },
      { expenseId: "taxi", memberId: "ana", amountCents: 100 },
      { expenseId: "taxi", memberId: "luis", amountCents: 100 },
    ];
    expect(pairwiseDebts(expenses, shares)).toEqual([
      { fromId: "luis", toId: "ana", amountCents: 100 },
      { fromId: "luis", toId: "vale", amountCents: 100 },
    ]);
  });

  it("splits a bill paid by two people", () => {
    const plan = pairwiseDebts(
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
    expect(plan).toEqual([{ fromId: "luis", toId: "vale", amountCents: 300 }]);
  });

  it("applies a payment and matches the net of each person", () => {
    const expenses = [{ id: "renta", payerMemberId: "ana", amountCents: 1000, deleted: false }];
    const shares = [
      { expenseId: "renta", memberId: "ana", amountCents: 400 },
      { expenseId: "renta", memberId: "vale", amountCents: 600 },
    ];
    const payments = [{ debtorMemberId: "vale", creditorMemberId: "ana", amountCents: 200 }];
    const plan = pairwiseDebts(expenses, shares, payments);
    expect(plan).toEqual([{ fromId: "vale", toId: "ana", amountCents: 400 }]);
    const nets = netBalances(["ana", "vale"], expenses, shares, payments);
    expect(nets.get("vale")).toBe(-400);
    expect(nets.get("ana")).toBe(400);
  });
});
