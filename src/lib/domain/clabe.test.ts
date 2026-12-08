import { describe, expect, it } from "vitest";
import { clabeCheckDigit, isValidClabe, normalizeClabe } from "./clabe";

describe("CLABE", () => {
  it("accepts the pey test account and rejects a flipped digit", () => {
    expect(isValidClabe("012180015826225713")).toBe(true);
    expect(isValidClabe("012180015826225714")).toBe(false);
    expect(normalizeClabe("0121 8001 5826 225713")).toBe("012180015826225713");
  });

  it("computes the check digit for an arbitrary prefix", () => {
    const prefix = "00201007777777777";
    const digit = clabeCheckDigit(prefix);
    expect(isValidClabe(`${prefix}${digit}`)).toBe(true);
  });
});
