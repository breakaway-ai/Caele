import { describe, expect, it } from "vitest";
import { formatMXN } from "@/lib/domain/money";
import { formatDay } from "@/lib/domain/time";
import {
  compactMXN,
  dateChipLabel,
  equalExact,
  equalPercents,
  equalShares,
  firstName,
  initials,
  payerView,
  saveBlocker,
  splitView,
  suggestCategory,
  summaryLine,
  type SplitView,
} from "./expense-form-model";

const people = [
  { id: "vale", name: "Vale Mendoza" },
  { id: "ana", name: "Ana Ruiz" },
  { id: "luis", name: "Luis Ortega" },
  { id: "sofi", name: "Sofi Beltrán" },
];

function baseSave(overrides: Partial<Parameters<typeof saveBlocker>[0]> = {}) {
  return {
    description: "Tacos al pastor",
    amount: "450.00",
    spentOn: "2026-12-09",
    mode: "equal" as const,
    involved: ["vale", "ana"],
    values: {},
    multi: false,
    payerAmounts: {},
    personIds: people.map((person) => person.id),
    ...overrides,
  };
}

describe("suggestCategory", () => {
  it("reads Mexican Spanish descriptions, including accents", () => {
    expect(suggestCategory("Tacos al pastor")).toBe("comida");
    expect(suggestCategory("Café con Ana")).toBe("comida");
    expect(suggestCategory("Uber al aeropuerto")).toBe("transporte");
    expect(suggestCategory("Cabaña en Zipolite")).toBe("hospedaje");
    expect(suggestCategory("Súper Soriana")).toBe("super");
    expect(suggestCategory("Renta del depa")).toBe("renta");
    expect(suggestCategory("Cover del antro")).toBe("salidas");
  });

  it("does not treat nearby words as a category", () => {
    expect(suggestCategory("barato")).toBeNull();
    expect(suggestCategory("Regalo")).toBeNull();
  });
});

describe("names and dates", () => {
  it("shortens names for the sentence and the avatar", () => {
    expect(firstName("Ana Ruiz")).toBe("Ana");
    expect(initials("Sofi Beltrán")).toBe("SB");
    expect(initials("Ana")).toBe("AN");
  });

  it("labels today and yesterday from a fixed calendar day", () => {
    expect(dateChipLabel("2026-12-09", "2026-12-09")).toBe("Hoy");
    expect(dateChipLabel("2026-12-08", "2026-12-09")).toBe("Ayer");
    expect(dateChipLabel("2026-12-01", "2026-12-09")).toBe(formatDay("2026-12-01"));
    expect(dateChipLabel("")).toBe("Fecha");
  });
});

describe("splitView", () => {
  it("keeps a trailing decimal point as a live amount", () => {
    const view = splitView("2999.", "equal", ["vale", "ana"], {});
    expect(view.balanced).toBe(true);
    expect(view.rows.reduce((acc, row) => acc + (row.amountCents ?? 0), 0)).toBe(299_900);
  });

  it("splits equal centavos that sum to the total", () => {
    const view = splitView("100.00", "equal", ["b", "a", "c"], {});
    expect(view.balanced).toBe(true);
    expect(view.label).toBe("Cuadra ✓");
    expect(view.rows.reduce((acc, row) => acc + (row.amountCents ?? 0), 0)).toBe(10_000);
    expect(view.rows.find((row) => row.memberId === "a")?.amountCents).toBe(3334);
  });

  it("shows what is missing in exact amounts and accepts a balanced split", () => {
    const open = splitView("450.00", "exact", ["vale", "ana"], { exact_vale: "200.00", exact_ana: "100" });
    expect(open.balanced).toBe(false);
    expect(open.label).toBe(`Faltan ${formatMXN(15000)}`);
    expect(open.rows.map((row) => row.amountCents)).toEqual([20000, 10000]);

    const closed = splitView("450.00", "exact", ["vale", "ana"], { exact_vale: "200.00", exact_ana: "250.00" });
    expect(closed.balanced).toBe(true);
    expect(closed.rows.reduce((acc, row) => acc + (row.amountCents ?? 0), 0)).toBe(45000);
  });

  it("asks for the missing percent and then allocates centavos", () => {
    const open = splitView("100.00", "percent", ["a", "b"], { percent_a: "40", percent_b: "40" });
    expect(open.label).toBe("Faltan 20%");
    const closed = splitView("100.00", "percent", ["a", "b", "c"], {
      percent_a: "33.34",
      percent_b: "33.33",
      percent_c: "33.33",
    });
    expect(closed.balanced).toBe(true);
    expect(closed.rows.reduce((acc, row) => acc + (row.amountCents ?? 0), 0)).toBe(10_000);
  });

  it("allocates shares and rejects a split where everyone has zero", () => {
    const view = splitView("800.00", "shares", ["marco", "luis", "ana", "sofi"], {
      shares_marco: "2",
      shares_luis: "1",
      shares_ana: "1",
      shares_sofi: "0",
    });
    expect(view.rows.map((row) => row.amountCents)).toEqual([40000, 20000, 20000, 0]);
    expect(splitView("800.00", "shares", ["marco"], { shares_marco: "0" }).balanced).toBe(false);
  });
});

describe("prefill helpers", () => {
  it("builds exact and percent values that the split accepts", () => {
    const exact = equalExact("100.00", ["b", "a", "c"]);
    expect(exact).toEqual({ exact_b: "33.33", exact_a: "33.34", exact_c: "33.33" });
    const fromExact = splitView("100.00", "exact", ["b", "a", "c"], exact ?? {});
    expect(fromExact.balanced).toBe(true);

    const percents = equalPercents(["b", "a", "c"]);
    expect(percents.percent_a).toBe("33.34");
    const fromPercent = splitView("100.00", "percent", ["b", "a", "c"], percents);
    expect(fromPercent.balanced).toBe(true);
    expect(fromPercent.rows.reduce((acc, row) => acc + (row.amountCents ?? 0), 0)).toBe(10_000);

    expect(equalShares(["a", "b"])).toEqual({ shares_a: "1", shares_b: "1" });
  });
});

describe("payerView and saveBlocker", () => {
  it("counts the remaining payer amount", () => {
    expect(payerView("450.00", { vale: "200", ana: "100" }, ["vale", "ana"]).label).toBe(`Faltan ${formatMXN(15000)}`);
    expect(payerView("450.00", { vale: "450.00" }, ["vale", "ana"]).balanced).toBe(true);
    expect(payerView("450.00", { vale: "500" }, ["vale"]).label).toBe(`Te pasas por ${formatMXN(5000)}`);
  });

  it("blocks save until the expense, the split and the payers balance", () => {
    expect(saveBlocker(baseSave({ amount: "" }))).toBe("Escribe el monto.");
    expect(saveBlocker(baseSave({ description: "T" }))).toBe("Describe el gasto.");
    expect(saveBlocker(baseSave({ involved: [] }))).toBe("Elige al menos a una persona.");
    expect(saveBlocker(baseSave({ mode: "exact", values: { exact_vale: "100" } }))).toMatch(/^Faltan /);
    expect(saveBlocker(baseSave({ multi: true, payerAmounts: { vale: "100" } }))).toMatch(/de quien pagó/);
    expect(saveBlocker(baseSave())).toBeNull();
  });
});

describe("summaryLine", () => {
  const split: SplitView = {
    balanced: true,
    label: "Cuadra ✓",
    rows: [
      { memberId: "vale", amountCents: 149950 },
      { memberId: "ana", amountCents: 149950 },
    ],
  };

  it("reads like the sticky bar", () => {
    const line = summaryLine({
      amount: "2999.00",
      meId: "vale",
      payerId: "vale",
      multi: false,
      payerAmounts: {},
      people,
      involvedIds: ["vale", "ana"],
      split,
      mode: "equal",
    });
    expect(compactMXN(299900)).toBe(formatMXN(299900).replace(/\.00$/, ""));
    expect(line).toBe(`${compactMXN(299900)} · tú pagaste · se divide entre 2`);
  });

  it("names another payer and counts several", () => {
    expect(
      summaryLine({
        amount: "80",
        meId: "vale",
        payerId: "ana",
        multi: false,
        payerAmounts: {},
        people,
        involvedIds: ["vale", "ana"],
        split: { balanced: true, label: "Cuadra ✓", rows: [{ memberId: "vale", amountCents: 4000 }, { memberId: "ana", amountCents: 4000 }] },
        mode: "equal",
      }),
    ).toContain("pagó Ana");
    expect(
      summaryLine({
        amount: "80",
        meId: "vale",
        payerId: "vale",
        multi: true,
        payerAmounts: { vale: "50", ana: "30" },
        people,
        involvedIds: ["vale"],
        split: { balanced: true, label: "Cuadra ✓", rows: [{ memberId: "vale", amountCents: 8000 }] },
        mode: "equal",
      }),
    ).toContain("pagaron 2");
  });

  it("names a custom split instead of an equal count", () => {
    const line = summaryLine({
      amount: "450.00",
      meId: "vale",
      payerId: "vale",
      multi: false,
      payerAmounts: {},
      people,
      involvedIds: ["vale", "ana", "luis"],
      split: {
        balanced: true,
        label: "Cuadra ✓",
        rows: [
          { memberId: "vale", amountCents: 20000 },
          { memberId: "ana", amountCents: 20000 },
          { memberId: "luis", amountCents: 5000 },
        ],
      },
      mode: "exact",
    });
    expect(line).toContain("montos exactos");
    expect(line).not.toContain("se divide");
  });
});
