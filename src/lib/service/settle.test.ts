import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { IDS } from "@/lib/data/seed";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import { saveExpense } from "./expenses";
import { setSimplify } from "./groups";
import { debtInContext, recordCash, simulatePayment, startCodi } from "./payments";

const SECRET = "whsec_dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMDAwMQ==";

describe("saldar con CoDi", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "caele-"));
    process.env.PEY_MODE = "mock";
    process.env.PEY_WEBHOOK_SECRET = SECRET;
    process.env.DEMO_CHARGE_CENTS = "1";
    process.env.DATA_MODE = "mock";
    setRepo(new MockRepo(path.join(dir, "caele.json")));
  });

  afterEach(async () => {
    setRepo(null);
    delete process.env.DEMO_CHARGE_CENTS;
    await rm(dir, { recursive: true, force: true });
  });

  it("cobra un centavo de demo, marca pagado una vez y baja la deuda", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    const ana = await repo.profile(IDS.ana);
    if (!vale || !ana) throw new Error("falta la semilla");

    const before = await debtInContext(IDS.oaxaca, IDS.valeP, IDS.anaP);
    expect(before).toBe(80_800);

    const paymentId = await startCodi(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.anaP,
      amountCents: before,
      intent: "pay",
    });
    const sent = await repo.payment(paymentId);
    expect(sent?.status).toBe("sent");
    expect(sent?.chargeCents).toBe(1);
    expect(sent?.amountCents).toBe(80_800);
    expect(sent?.bankAccountId).toBe("mock_ba_ana");
    expect(sent?.qrImage).toBeTruthy();

    await simulatePayment(paymentId);
    await simulatePayment(paymentId);
    const paid = await repo.payment(paymentId);
    expect(paid?.status).toBe("paid");
    expect(await debtInContext(IDS.oaxaca, IDS.valeP, IDS.anaP)).toBe(0);
  });

  it("registra efectivo y rechaza un cobro si la CLABE no está activa", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    const ana = await repo.profile(IDS.ana);
    if (!vale || !ana) throw new Error("falta la semilla");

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
    expect(owed).toBeGreaterThan(0);
    await expect(
      startCodi(vale, {
        groupId: IDS.oaxaca,
        debtorPersonId: IDS.valeP,
        creditorPersonId: IDS.luisP,
        amountCents: owed,
        intent: "pay",
      }),
    ).rejects.toThrow(/CLABE/);

    const cash = await recordCash(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.anaP,
      amountCents: 100,
    });
    expect((await repo.payment(cash))?.status).toBe("paid");
    expect((await repo.payment(cash))?.method).toBe("cash");
  });
});
