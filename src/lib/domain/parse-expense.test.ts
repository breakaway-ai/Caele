import { describe, expect, it } from "vitest";
import { classifyUtterance, groupPhrase, parseExpenseUtterance, parseParticipantClause } from "./parse-expense";

describe("parseExpenseUtterance", () => {
  it("reads a split among named friends and the sender", () => {
    const parsed = parseExpenseUtterance("Pagué 450 de tacos entre Ana, Luis y yo");
    expect(parsed).toEqual({
      amountCents: 45000,
      description: "tacos",
      participants: ["ana", "luis", "yo"],
      mode: "equal",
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

  it("reads an exact share and leaves the rest for the others", () => {
    const parsed = parseExpenseUtterance(
      "pagué unos tacos, fueron 400 y de esos 289 son solo de mau, lo demás es de santi y mío",
    );
    expect(parsed).toEqual({
      amountCents: 40000,
      description: "tacos",
      participants: ["mau", "santi", "yo"],
      mode: "exact",
      exactCents: { mau: 28900 },
    });
  });

  it("treats los 3 and todos as the whole group, including a leading por eso", () => {
    expect(parseExpenseUtterance("pagué 623 de una renta de zapatos entre los 3")).toEqual({
      amountCents: 62300,
      description: "una renta de zapatos",
      participants: ["los 3"],
      mode: "equal",
    });
    expect(parseExpenseUtterance("por eso, pagué 623 dividido entre todos")).toEqual({
      amountCents: 62300,
      description: "",
      participants: ["todos"],
      mode: "equal",
    });
  });
});

describe("parseParticipantClause", () => {
  it("keeps a who-only follow-up and the group-wide phrases", () => {
    expect(parseParticipantClause("dividido entre marco, santiago y yo")).toEqual(["marco", "santiago", "yo"]);
    expect(parseParticipantClause("entre todos")).toEqual(["entre todos"]);
    expect(parseParticipantClause("entre los 3")).toEqual(["entre los 3"]);
    expect(parseParticipantClause("entre todos nosotros")).toEqual(["entre todos nosotros"]);
    expect(parseParticipantClause("el grupo")).toEqual(["el grupo"]);
    expect(parseParticipantClause("nosotros")).toEqual(["nosotros"]);
    expect(parseParticipantClause("pagué 623 de una renta de zapatos entre los 3")).toBeNull();
  });
});

describe("groupPhrase", () => {
  it("recognizes the ways people mean everyone", () => {
    for (const phrase of ["todos", "entre todos", "el grupo", "nosotros", "entre todos nosotros", "todo el grupo"]) {
      expect(groupPhrase(phrase)).toEqual({ kind: "all" });
    }
    expect(groupPhrase("los 3")).toEqual({ kind: "count", count: 3 });
    expect(groupPhrase("los tres")).toEqual({ kind: "count", count: 3 });
    expect(groupPhrase("marco")).toBeNull();
  });
});

describe("classifyUtterance", () => {
  it("tells a confirmation apart from a balance question and an approval", () => {
    expect(classifyUtterance("Sí")).toEqual({ type: "yes" });
    expect(classifyUtterance("simon")).toEqual({ type: "yes" });
    expect(classifyUtterance("cáele")).toEqual({ type: "yes" });
    expect(classifyUtterance("no, cancela")).toEqual({ type: "no" });
    expect(classifyUtterance("apruebo")).toEqual({ type: "approve" });
    expect(classifyUtterance("¿Cuánto debo?")).toEqual({ type: "balance" });
  });
});
