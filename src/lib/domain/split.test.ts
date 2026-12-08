import { describe, expect, it } from "vitest";
import { SplitError, computeShares } from "./split";

describe("computeShares", () => {
  it("splits equally and gives leftover centavos to the earliest ids", () => {
    const shares = computeShares(100, "equal", [
      { memberId: "b" },
      { memberId: "a" },
      { memberId: "c" },
    ]);
    expect(shares.map((s) => s.amountCents)).toEqual([33, 34, 33]);
    expect(shares.reduce((acc, s) => acc + s.amountCents, 0)).toBe(100);
  });

  it("requires exact amounts to add up to the total", () => {
    expect(() =>
      computeShares(1000, "exact", [
        { memberId: "a", exactCents: 400 },
        { memberId: "b", exactCents: 500 },
      ]),
    ).toThrow(SplitError);
    const shares = computeShares(1000, "exact", [
      { memberId: "a", exactCents: 400 },
      { memberId: "b", exactCents: 600 },
    ]);
    expect(shares.map((s) => [s.memberId, s.amountCents])).toEqual([
      ["a", 400],
      ["b", 600],
    ]);
  });

  it("turns percentages into centavos that sum to the total", () => {
    const shares = computeShares(100, "percent", [
      { memberId: "a", percent: 33.33 },
      { memberId: "b", percent: 33.33 },
      { memberId: "c", percent: 33.34 },
    ]);
    expect(shares.reduce((acc, s) => acc + s.amountCents, 0)).toBe(100);
    expect(shares.find((s) => s.memberId === "c")?.amountCents).toBe(34);
  });

  it("rejects percentages that do not sum to 100", () => {
    expect(() =>
      computeShares(500, "percent", [
        { memberId: "a", percent: 40 },
        { memberId: "b", percent: 40 },
      ]),
    ).toThrow(/100/);
  });

  it("splits by shares and drops someone with zero parts", () => {
    const shares = computeShares(80000, "shares", [
      { memberId: "marco", shares: 2 },
      { memberId: "luis", shares: 1 },
      { memberId: "ana", shares: 1 },
      { memberId: "sofi", shares: 0 },
    ]);
    expect(shares.map((s) => s.amountCents)).toEqual([40000, 20000, 20000, 0]);
  });
});
