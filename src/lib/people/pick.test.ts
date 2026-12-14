import { describe, expect, it } from "vitest";
import { filterPickablePeople, needsContact, type PickablePerson } from "./pick";

const people: PickablePerson[] = [
  { id: "ana", name: "Ana Ruiz", email: "ana@caele.app", phone10: "5500000002" },
  { id: "luis", name: "Luis Ortega", email: "luis@caele.app", phone10: "5500000003" },
  { id: "sofi", name: "Sofi Beltrán", email: null, phone10: "5500000004" },
];

describe("filterPickablePeople", () => {
  it("returns everyone when the query is blank", () => {
    expect(filterPickablePeople(people, "  ")).toEqual(people);
  });

  it("matches name, email, phone digits and ignores accents", () => {
    expect(filterPickablePeople(people, "ruiz").map((person) => person.id)).toEqual(["ana"]);
    expect(filterPickablePeople(people, "LUIS@caele").map((person) => person.id)).toEqual(["luis"]);
    expect(filterPickablePeople(people, "beltran").map((person) => person.id)).toEqual(["sofi"]);
    expect(filterPickablePeople(people, "55 0000 0003").map((person) => person.id)).toEqual(["luis"]);
    expect(filterPickablePeople(people, "nadie")).toEqual([]);
  });
});

describe("needsContact", () => {
  it("asks for a contact only when nothing was picked or typed", () => {
    expect(needsContact({ personId: "", email: "", phone: "" })).toBe(true);
    expect(needsContact({ personId: "  ", email: " ", phone: "" })).toBe(true);
    expect(needsContact({ personId: "ana", email: "", phone: "" })).toBe(false);
    expect(needsContact({ personId: "", email: "", phone: "5511111111" })).toBe(false);
  });
});
