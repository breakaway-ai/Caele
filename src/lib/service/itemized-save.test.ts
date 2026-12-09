import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { IDS } from "@/lib/data/seed";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import type { Repo } from "@/lib/data/types";
import { saveItemizedExpense } from "./itemized";

describe("saveItemizedExpense", () => {
  let dir = "";

  afterEach(async () => {
    setRepo(null);
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("drops the expense when the ticket lines fail, then a retry does not collide", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "caele-ticket-"));
    const inner = new MockRepo(path.join(dir, "caele.json"));
    let calls = 0;
    const repo = new Proxy(inner, {
      get(target, prop, receiver) {
        if (prop === "replaceReceipt") {
          return async (receipt: Parameters<Repo["replaceReceipt"]>[0]) => {
            calls += 1;
            if (calls === 1) throw new Error('new row violates check constraint "receipt_assignments_units_check"');
            return target.replaceReceipt.call(target, receipt);
          };
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as Repo;
    setRepo(repo);
    const vale = await inner.profile(IDS.vale);
    if (!vale) throw new Error("falta la semilla");
    const before = (await inner.expensesInGroups([IDS.oaxaca])).length;
    const input = {
      groupId: IDS.oaxaca,
      merchant: "Taquería",
      description: "Taquería",
      category: "comida",
      spentOn: "2026-12-08",
      notes: null,
      totalCents: 5_000,
      taxCents: 0,
      tipCents: 0,
      discountCents: 0,
      adjustmentMode: "proportional" as const,
      splitMode: "itemized" as const,
      payerId: IDS.valeP,
      items: [{ id: "client-tacos", name: "Tacos", quantity: 1, lineCents: 5_000 }],
      assignments: [{ itemId: "client-tacos", personId: IDS.valeP, units: null }],
      parts: [],
    };

    await expect(saveItemizedExpense(vale, input)).rejects.toThrow(/enteros mayores a cero/);
    expect(await inner.expensesInGroups([IDS.oaxaca])).toHaveLength(before);

    const saved = await saveItemizedExpense(vale, input);
    expect(await inner.expensesInGroups([IDS.oaxaca])).toHaveLength(before + 1);
    const receipt = await inner.receiptFor(saved.id);
    expect(receipt?.items[0]?.id).not.toBe("client-tacos");
  });

  it("rejects a blank mixed with units before writing", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "caele-ticket-"));
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    if (!vale) throw new Error("falta la semilla");
    const before = (await repo.expensesInGroups([IDS.oaxaca])).length;
    await expect(
      saveItemizedExpense(vale, {
        groupId: IDS.oaxaca,
        merchant: "Taquería",
        description: "Taquería",
        category: "comida",
        spentOn: "2026-12-08",
        notes: null,
        totalCents: 7_500,
        taxCents: 0,
        tipCents: 0,
        discountCents: 0,
        adjustmentMode: "proportional",
        splitMode: "itemized",
        payerId: IDS.valeP,
        items: [{ id: "aguas", name: "Agua", quantity: 3, lineCents: 7_500 }],
        assignments: [
          { itemId: "aguas", personId: IDS.valeP, units: 1 },
          { itemId: "aguas", personId: IDS.anaP, units: 1 },
          { itemId: "aguas", personId: IDS.luisP, units: null },
        ],
        parts: [],
      }),
    ).rejects.toThrow(/Completa las unidades/);
    expect(await repo.expensesInGroups([IDS.oaxaca])).toHaveLength(before);
  });
});
