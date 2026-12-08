import { describe, expect, it } from "vitest";
import { classifyUtterance, parseExpenseUtterance } from "./parse-expense";

describe("parseExpenseUtterance", () => {
  it("reads a split among named friends and the sender", () => {
    const parsed = parseExpenseUtterance("Pagué 450 de tacos entre Ana, Luis y yo");
    expect(parsed).toEqual({
      amountCents: 45000,
      description: "tacos",
      participants: ["ana", "luis", "yo"],
    });
  });

  it("accepts cents and the word puse", () => {
    const parsed = parseExpenseUtterance("puse 89.50 por el café entre Sofi y yo");
    expect(parsed?.amountCents).toBe(8950);
    expect(parsed?.description).toBe("el cafe");
    expect(parsed?.participants).toEqual(["sofi", "yo"]);
  });

  it("ignores lines that are not expenses", () => {
    expect(parseExpenseUtterance("¿cuánto debo?")).toBeNull();
  });
});

describe("classifyUtterance", () => {
  it("tells a confirmation apart from a balance question and an approval", () => {
    expect(classifyUtterance("Sí")).toEqual({ type: "yes" });
    expect(classifyUtterance("cáele")).toEqual({ type: "yes" });
    expect(classifyUtterance("no, cancela")).toEqual({ type: "no" });
    expect(classifyUtterance("apruebo")).toEqual({ type: "approve" });
    expect(classifyUtterance("¿Cuánto debo?")).toEqual({ type: "balance" });
  });
});
