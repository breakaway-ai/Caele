import { describe, expect, it } from "vitest";
import { classifyIva, settleItemized, splitLine, tipChoiceFor, tipFromPercent, type ItemAssignment, type ItemLine } from "./itemized";

const vale = "vale";
const ana = "ana";
const luis = "luis";

const items: ItemLine[] = [
  { id: "tacos", name: "Tacos al pastor", quantity: 2, lineCents: 5600 },
  { id: "quesa", name: "Quesadilla", quantity: 1, lineCents: 4500 },
  { id: "aguas", name: "Agua de horchata", quantity: 3, lineCents: 7500 },
  { id: "guac", name: "Guacamole", quantity: 1, lineCents: 6000 },
];

const assignments: ItemAssignment[] = [
  { itemId: "tacos", personId: vale, units: null },
  { itemId: "tacos", personId: ana, units: null },
  { itemId: "quesa", personId: luis, units: null },
  { itemId: "aguas", personId: vale, units: 1 },
  { itemId: "aguas", personId: ana, units: 1 },
  { itemId: "aguas", personId: luis, units: 1 },
  { itemId: "guac", personId: vale, units: null },
  { itemId: "guac", personId: ana, units: null },
  { itemId: "guac", personId: luis, units: null },
];

describe("splitLine", () => {
  it("splits a line evenly and gives the extra centavo to the earlier id", () => {
    const shares = splitLine({ id: "x", name: "Café", quantity: 1, lineCents: 100 }, [
      { itemId: "x", personId: "b", units: null },
      { itemId: "x", personId: "a", units: null },
    ]);
    expect(shares.get("a")).toBe(50);
    expect(shares.get("b")).toBe(50);
    const odd = splitLine({ id: "x", name: "Café", quantity: 1, lineCents: 101 }, [
      { itemId: "x", personId: "b", units: null },
      { itemId: "x", personId: "a", units: null },
    ]);
    expect((odd.get("a") ?? 0) + (odd.get("b") ?? 0)).toBe(101);
    expect(odd.get("a")).toBe(51);
  });

  it("splits by units and leaves unclaimed units out", () => {
    const shares = splitLine({ id: "aguas", name: "Agua", quantity: 3, lineCents: 7500 }, [
      { itemId: "aguas", personId: vale, units: 1 },
      { itemId: "aguas", personId: ana, units: 1 },
    ]);
    expect((shares.get(vale) ?? 0) + (shares.get(ana) ?? 0)).toBe(5000);
    expect(shares.get(vale)).toBe(shares.get(ana));
  });
});

describe("settleItemized", () => {
  const base = {
    items,
    assignments,
    taxCents: 3776,
    tipCents: 3500,
    discountCents: 0,
    totalCents: 30876,
    mode: "proportional" as const,
  };

  it("keeps a restaurant ticket exact and proportional", () => {
    const result = settleItemized(base);
    expect(result.itemSumCents).toBe(23600);
    expect(result.unassignedCents).toBe(0);
    expect(result.differenceCents).toBe(0);
    expect(result.perPerson.reduce((acc, row) => acc + row.totalCents, 0)).toBe(30876);
    expect(result.perPerson.reduce((acc, row) => acc + row.taxCents, 0)).toBe(3776);
    expect(result.perPerson.reduce((acc, row) => acc + row.tipCents, 0)).toBe(3500);
    const byId = new Map(result.perPerson.map((row) => [row.personId, row]));
    expect(byId.get(vale)?.itemsCents).toBe(7300);
    expect(byId.get(ana)?.itemsCents).toBe(7300);
    expect(byId.get(luis)?.itemsCents).toBe(9000);
    expect(Math.abs((byId.get(vale)?.totalCents ?? 0) - (byId.get(ana)?.totalCents ?? 0))).toBeLessThanOrEqual(1);
    expect(byId.get(luis)?.totalCents ?? 0).toBeGreaterThan(byId.get(vale)?.totalCents ?? 0);
  });

  it("splits tax and tip evenly when asked", () => {
    const result = settleItemized({ ...base, mode: "even" });
    const tax = result.perPerson.map((row) => row.taxCents).sort((a, b) => a - b);
    expect(tax.reduce((acc, cents) => acc + cents, 0)).toBe(3776);
    expect(tax[2]! - tax[0]!).toBeLessThanOrEqual(1);
    expect(result.perPerson.reduce((acc, row) => acc + row.totalCents, 0)).toBe(30876);
  });

  it("adds servicio and envío on top of the items, to the centavo", () => {
    const result = settleItemized({ ...base, extraCents: 500, totalCents: 31376 });
    expect(result.explainedCents).toBe(31376);
    expect(result.differenceCents).toBe(0);
    expect(result.perPerson.reduce((acc, row) => acc + row.extraCents, 0)).toBe(500);
    expect(result.perPerson.reduce((acc, row) => acc + row.totalCents, 0)).toBe(31376);
  });

  it("prorates a discount and flags a total that does not match", () => {
    const result = settleItemized({ ...base, discountCents: 1000, totalCents: 30000 });
    expect(result.explainedCents).toBe(23600 + 3776 + 3500 - 1000);
    expect(result.differenceCents).toBe(30000 - result.explainedCents);
    expect(result.perPerson.reduce((acc, row) => acc + row.discountCents, 0)).toBe(1000);
    expect(result.perPerson.reduce((acc, row) => acc + row.totalCents, 0)).toBe(30000);
    expect(result.perPerson.every((row) => row.totalCents > 0)).toBe(true);
  });
});

describe("classifyIva", () => {
  it("adds IVA only when it is listed apart from the prices", () => {
    expect(
      classifyIva({ itemSumCents: 23600, taxCents: 3776, tipCents: 3500, discountCents: 0, totalCents: 30876 }),
    ).toEqual({ exclusiveCents: 3776, includedCents: 0 });
  });

  it("ignores IVA that is already inside the prices", () => {
    expect(
      classifyIva({ itemSumCents: 30876, taxCents: 3776, tipCents: 0, discountCents: 0, totalCents: 30876 }),
    ).toEqual({ exclusiveCents: 0, includedCents: 3776 });
    expect(
      classifyIva({ itemSumCents: 27376, taxCents: 3776, tipCents: 3500, discountCents: 0, totalCents: 30876 }),
    ).toEqual({ exclusiveCents: 0, includedCents: 3776 });
  });
});

describe("tipChoiceFor", () => {
  it("stays empty unless the ticket already has a tip", () => {
    expect(tipChoiceFor(23600, 0)).toBe("none");
    expect(tipChoiceFor(23600, 2360)).toBe("10");
    expect(tipChoiceFor(23600, 3540)).toBe("15");
    expect(tipChoiceFor(23600, 3500)).toBe("other");
  });
});

describe("tipFromPercent", () => {
  it("rounds 10% and 15% of the items", () => {
    expect(tipFromPercent(23600, 10)).toBe(2360);
    expect(tipFromPercent(23600, 15)).toBe(3540);
  });
});
