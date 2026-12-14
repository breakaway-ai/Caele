import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { IDS } from "@/lib/data/seed";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import { setPeyFetcher } from "@/lib/pey/client";
import { mapStatus, syncClabeStatuses } from "./account";
import { saveExpense } from "./expenses";
import { setSimplify } from "./groups";
import { debtInContext, startCodi } from "./payments";

describe("estado de la CLABE", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "caele-clabe-"));
    process.env.DATA_MODE = "mock";
    process.env.PEY_MODE = "mock";
    setRepo(new MockRepo(path.join(dir, "caele.json")));
  });

  afterEach(async () => {
    setRepo(null);
    setPeyFetcher(null);
    delete process.env.PEY_MODE;
    delete process.env.PEY_API_KEY;
    await rm(dir, { recursive: true, force: true });
  });

  it("traduce el estado de pey", () => {
    expect(mapStatus("PENDING")).toBe("pending");
    expect(mapStatus("PROCESSING")).toBe("processing");
    expect(mapStatus("ACTIVE")).toBe("active");
    expect(mapStatus("ERROR")).toBe("error");
  });

  it("no cobra con CoDi si la CLABE no está activa", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    if (!vale) throw new Error("falta la semilla");
    await setSimplify(vale, IDS.oaxaca, false);
    await saveExpense(vale, {
      groupId: IDS.oaxaca,
      amountCents: 2000,
      description: "Café",
      category: "comida",
      spentOn: "2026-12-06",
      notes: null,
      splitMode: "equal",
      payers: [{ personId: IDS.luisP, amountCents: 2000 }],
      parts: [{ memberId: IDS.valeP }, { memberId: IDS.luisP }],
    });
    const owed = await debtInContext(IDS.oaxaca, IDS.valeP, IDS.luisP);
    const before = (await repo.paymentsForGroups([IDS.oaxaca])).length;
    let called = false;
    setPeyFetcher(async () => {
      called = true;
      return new Response("{}", { status: 500 });
    });
    await expect(
      startCodi(vale, {
        groupId: IDS.oaxaca,
        debtorPersonId: IDS.valeP,
        creditorPersonId: IDS.luisP,
        amountCents: owed,
        intent: "pay",
      }),
    ).rejects.toThrow(/CLABE/);
    expect(called).toBe(false);
    expect(await repo.paymentsForGroups([IDS.oaxaca])).toHaveLength(before);
  });

  it("en live activa o marca error según GET /bank-account/{id}", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const ana = await repo.profile(IDS.ana);
    const luis = await repo.profile(IDS.luis);
    if (!ana || !luis) throw new Error("falta la semilla");
    await repo.updateProfile(ana.id, { peyBankAccountId: "ba_ana", codiStatus: "pending", clabeLast4: "5713" });
    await repo.updateProfile(luis.id, { peyBankAccountId: "ba_luis", codiStatus: "processing", clabeLast4: "1234" });
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-key";
    setPeyFetcher(async (input) => {
      const url = String(input);
      if (url.endsWith("/bank-account/ba_ana")) {
        return new Response(JSON.stringify({ id: "ba_ana", codiStatus: "ACTIVE" }), { status: 200 });
      }
      if (url.endsWith("/bank-account/ba_luis")) {
        return new Response(JSON.stringify({ id: "ba_luis", codiStatus: "ERROR", errorMessage: "clabe" }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    });
    const counts = await syncClabeStatuses();
    expect(counts).toEqual({ checked: 2, activated: 1, errored: 1 });
    expect((await repo.profile(ana.id))?.codiStatus).toBe("active");
    expect((await repo.profile(luis.id))?.codiStatus).toBe("error");
  });
});
