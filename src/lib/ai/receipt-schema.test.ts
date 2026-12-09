import { describe, expect, it } from "vitest";
import { SAMPLE_TICKET } from "@/lib/domain/sample-ticket";
import { mapReceiptExtraction, receiptExtractionSchema, type ReceiptExtraction } from "./receipt-schema";
import { extractReceipt } from "./receipt";

const modelOutput: ReceiptExtraction = {
  merchant: "Taquería El Pastor",
  spentOn: "2026-12-08",
  category: "comida",
  items: [
    { name: "Tacos al pastor", quantity: 2, unitPesos: 28, linePesos: 56 },
    { name: "Quesadilla", quantity: 1, unitPesos: 45, linePesos: 45 },
    { name: "Agua de horchata", quantity: 3, unitPesos: 25, linePesos: 75 },
    { name: "Guacamole", quantity: 1, unitPesos: 60, linePesos: 60 },
    { name: " ", quantity: 1, unitPesos: 0, linePesos: 0 },
  ],
  subtotalPesos: 236,
  taxPesos: 37.76,
  tipPesos: 35,
  discountPesos: null,
  totalPesos: 308.76,
};

describe("mapReceiptExtraction", () => {
  it("accepts the schema and maps a taquería ticket into centavos", () => {
    const parsed = receiptExtractionSchema.parse(modelOutput);
    const mapped = mapReceiptExtraction(parsed);
    expect(mapped).not.toBeNull();
    expect(mapped?.merchant).toBe(SAMPLE_TICKET.merchant);
    expect(mapped?.totalCents).toBe(SAMPLE_TICKET.totalCents);
    expect(mapped?.taxCents).toBe(SAMPLE_TICKET.taxCents);
    expect(mapped?.tipCents).toBe(SAMPLE_TICKET.tipCents);
    expect(mapped?.discountCents).toBe(0);
    expect(mapped?.items.map((item) => item.lineCents)).toEqual(SAMPLE_TICKET.items.map((item) => item.lineCents));
    expect(mapped?.differenceCents).toBe(0);
    expect(mapped?.ivaExclusive).toBe(true);
  });

  it("drops IVA that is already included in the prices", () => {
    const mapped = mapReceiptExtraction({
      ...modelOutput,
      items: [{ name: "Cuenta", quantity: 1, unitPesos: 308.76, linePesos: 308.76 }],
      subtotalPesos: 308.76,
      taxPesos: 37.76,
      tipPesos: 0,
      totalPesos: 308.76,
    });
    expect(mapped?.ivaExclusive).toBe(false);
    expect(mapped?.taxCents).toBe(0);
    expect(mapped?.differenceCents).toBe(0);
  });

  it("flags a total that the lines do not explain", () => {
    const mapped = mapReceiptExtraction({ ...modelOutput, totalPesos: 300 });
    expect(mapped?.differenceCents).not.toBe(0);
    expect(mapped?.totalCents).toBe(30_000);
  });

  it("rejects a ticket with no total", () => {
    expect(mapReceiptExtraction({ ...modelOutput, totalPesos: 0 })).toBeNull();
  });
});

describe("extractReceipt", () => {
  it("uses the injected model and does not call the network", async () => {
    let calls = 0;
    const mapped = await extractReceipt(new Uint8Array([1, 2, 3]), "image/png", async () => {
      calls += 1;
      return modelOutput;
    });
    expect(calls).toBe(1);
    expect(mapped?.totalCents).toBe(SAMPLE_TICKET.totalCents);
    expect(mapped?.items).toHaveLength(4);
  });
});
