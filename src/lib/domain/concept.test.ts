import { describe, expect, it } from "vitest";
import { buildConcept } from "./concept";

describe("concepto CoDi", () => {
  it("no lleva el prefijo DEMO", () => {
    expect(buildConcept("Viaje a Oaxaca")).toBe("Caele Viaje a Oaxaca");
    expect(buildConcept("Cena")).not.toMatch(/DEMO/i);
  });
});
