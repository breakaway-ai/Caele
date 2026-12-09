import { describe, expect, it } from "vitest";
import { debtSentence, paidLine } from "./balance";

describe("debtSentence", () => {
  it("speaks to the signed-in person", () => {
    expect(
      debtSentence({ meId: "ana", fromId: "ana", toId: "vale", fromName: "Ana Ruiz", toName: "Vale Mendoza", amount: "$285.69" }),
    ).toBe("Le debes $285.69 a Vale");
    expect(
      debtSentence({ meId: "vale", fromId: "ana", toId: "vale", fromName: "Ana Ruiz", toName: "Vale Mendoza", amount: "$285.69" }),
    ).toBe("Ana te debe $285.69");
    expect(
      debtSentence({ meId: "luis", fromId: "ana", toId: "vale", fromName: "Ana Ruiz", toName: "Vale Mendoza", amount: "$10.00" }),
    ).toBe("Ana Ruiz le debe $10.00 a Vale Mendoza");
  });
});

describe("paidLine", () => {
  it("says who paid and which split", () => {
    expect(
      paidLine({
        meId: "ana",
        payerIds: ["vale"],
        nameOf: () => "Vale Mendoza",
        mode: "equal",
        shareCount: 3,
      }),
    ).toBe("Pagó Vale · entre 3");
    expect(
      paidLine({
        meId: "vale",
        payerIds: ["vale"],
        nameOf: () => "Vale Mendoza",
        mode: "exact",
        shareCount: 3,
      }),
    ).toBe("Pagaste tú · montos exactos");
  });
});
