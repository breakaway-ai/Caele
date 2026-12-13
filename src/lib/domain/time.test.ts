import { describe, expect, it } from "vitest";
import { todayMX } from "./time";

describe("todayMX", () => {
  it("uses the Mexico City calendar, not UTC", () => {
    const late = new Date("2026-12-13T05:30:00Z");
    expect(late.toISOString().slice(0, 10)).toBe("2026-12-13");
    expect(todayMX(late)).toBe("2026-12-12");
  });
});
