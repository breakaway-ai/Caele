import { describe, expect, it } from "vitest";
import { resolveSplit, type SplitPerson } from "./resolve-split";

const marco: SplitPerson = { id: "10000000-0000-4000-8000-000000000001", displayName: "Marco Randu Retana Vargas", phone10: "5510000001" };
const mau: SplitPerson = { id: "20000000-0000-4000-8000-000000000002", displayName: "mau garcia", phone10: "5520000002" };
const santi: SplitPerson = { id: "30000000-0000-4000-8000-000000000003", displayName: "sANTIAGO", phone10: "5530000003" };
const people = [marco, mau, santi];

describe("resolveSplit", () => {
  it("gives mau 289 and splits the rest in centavos", () => {
    const resolved = resolveSplit(
      {
        amountCents: 40_000,
        participants: ["mau", "santi", "yo"],
        mode: "exact",
        exactCents: { mau: 28_900 },
      },
      people,
      marco.phone10,
    );
    expect(resolved).toMatchObject({ mode: "exact" });
    if (!("lines" in resolved)) throw new Error("esperaba el reparto");
    expect(resolved.lines.map((line) => [line.name, line.amountCents])).toEqual([
      ["mau garcia", 28_900],
      ["sANTIAGO", 5_550],
      ["Marco Randu Retana Vargas", 5_550],
    ]);
    expect(resolved.lines.reduce((acc, line) => acc + line.amountCents, 0)).toBe(40_000);
  });

  it("assigns the leftover centavo to the smaller member id", () => {
    const resolved = resolveSplit(
      {
        amountCents: 10_001,
        participants: ["mau", "santi", "yo"],
        mode: "exact",
        exactCents: { mau: 5_000 },
      },
      people,
      marco.phone10,
    );
    if (!("lines" in resolved)) throw new Error("esperaba el reparto");
    expect(resolved.lines.map((line) => line.amountCents)).toEqual([5_000, 2_500, 2_501]);
  });

  it("splits los 3 and todos across every member, with the same remainder rule", () => {
    for (const participants of [["los 3"], ["todos"], ["entre todos"], ["el grupo"], ["nosotros"], ["entre todos nosotros"]]) {
      const resolved = resolveSplit({ amountCents: 62_300, participants, mode: "equal" }, people, marco.phone10);
      if (!("lines" in resolved)) throw new Error(participants.join(" "));
      expect(resolved.lines.map((line) => [line.memberId, line.amountCents])).toEqual([
        [marco.id, 20_767],
        [mau.id, 20_767],
        [santi.id, 20_766],
      ]);
      expect(resolved.lines.reduce((acc, line) => acc + line.amountCents, 0)).toBe(62_300);
    }
  });

  it("rejects a counted phrase that does not match the group", () => {
    const resolved = resolveSplit({ amountCents: 62_300, participants: ["los 4"], mode: "equal" }, people, marco.phone10);
    expect(resolved).toEqual({ error: 'En el grupo son 3, no 4. Si van todos, di "entre todos".' });
  });

  it("matches nicknames and case, and dedupes the speaker", () => {
    const resolved = resolveSplit(
      { amountCents: 62_300, participants: ["marco", "Santiago", "yo"], mode: "equal" },
      people,
      marco.phone10,
    );
    if (!("lines" in resolved)) throw new Error("esperaba el reparto");
    expect(resolved.lines.map((line) => line.memberId)).toEqual([marco.id, santi.id]);
    expect(resolved.lines.map((line) => line.amountCents)).toEqual([31_150, 31_150]);
  });

  it("fuzzy-matches santi to sANTIAGO and mau to mau garcia", () => {
    const resolved = resolveSplit(
      { amountCents: 100, participants: ["santi", "mau"], mode: "equal" },
      people,
      marco.phone10,
    );
    if (!("lines" in resolved)) throw new Error("esperaba el reparto");
    expect(resolved.lines.map((line) => line.memberId)).toEqual([santi.id, mau.id]);
  });

  it("does not guess when two people share a name", () => {
    const ana: SplitPerson = { id: "a", displayName: "Ana Ruiz", phone10: "1" };
    const other: SplitPerson = { id: "b", displayName: "Ana Lopez", phone10: "2" };
    const resolved = resolveSplit({ amountCents: 100, participants: ["ana"], mode: "equal" }, [ana, other], "1");
    expect(resolved).toEqual({
      error: 'Hay más de una persona para "ana". En el grupo están: Ana Ruiz, Ana Lopez.',
    });
  });
});
