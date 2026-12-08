import { describe, expect, it } from "vitest";
import { formatPhone, toE164, toPhone10, toWaId } from "./phone";

describe("phone", () => {
  it("reads a Mexican number from a form, with or without country code", () => {
    expect(toPhone10("55 0000 0001")).toBe("5500000001");
    expect(toPhone10("+52 55 0000 0001")).toBe("5500000001");
    expect(toPhone10("5215500000001")).toBe("5500000001");
    expect(toPhone10("12345")).toBeNull();
  });

  it("does not treat a foreign WhatsApp id as a Mexican mobile", () => {
    expect(toPhone10("4512345678", "whatsapp")).toBeNull();
    expect(toPhone10("5215500000001", "whatsapp")).toBe("5500000001");
    expect(toPhone10("525500000001", "whatsapp")).toBe("5500000001");
  });

  it("formats for people, E.164 and WhatsApp", () => {
    expect(formatPhone("5500000001")).toBe("55 0000 0001");
    expect(toE164("5500000001")).toBe("+525500000001");
    expect(toWaId("5500000001")).toBe("525500000001");
  });
});
