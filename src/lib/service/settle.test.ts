import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { IDS } from "@/lib/data/seed";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import { saveExpense } from "./expenses";
import { setSimplify } from "./groups";
import { setPeyFetcher } from "@/lib/pey/client";
import { applyWebhook, debtInContext, paymentView, recordCash, simulatePayment, simulatePaymentFor, startCodi } from "./payments";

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
    setPeyFetcher(null);
    delete process.env.DEMO_CHARGE_CENTS;
    delete process.env.PEY_MODE;
    delete process.env.PEY_API_KEY;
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
    const fallbackId = await startCodi(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.luisP,
      amountCents: owed,
      intent: "pay",
    });
    expect((await repo.payment(fallbackId))?.bankAccountId).toBeNull();

    const cash = await recordCash(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.anaP,
      amountCents: 100,
    });
    expect((await repo.payment(cash))?.status).toBe("paid");
    expect((await repo.payment(cash))?.method).toBe("cash");
  });

  it("no deja simular el pago a quien no es parte", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    const luis = await repo.profile(IDS.luis);
    if (!vale || !luis) throw new Error("falta la semilla");
    const paymentId = await startCodi(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.anaP,
      amountCents: 100,
      intent: "pay",
    });
    await expect(simulatePaymentFor(luis, paymentId)).rejects.toThrow(/simular/);
  });

  it("en live manda el cobro a la cuenta de la API key si la CLABE es de la demo", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    if (!vale) throw new Error("falta la semilla");
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-key";
    const bodies: unknown[] = [];
    setPeyFetcher(async (_input, init) => {
      const url = String(_input);
      if (init?.body) bodies.push(JSON.parse(String(init.body)));
      if (url.endsWith("/codi/pn")) return new Response(JSON.stringify({ transactionId: "T1", codiId: "C1" }), { status: 200 });
      if (url.endsWith("/codi/qr")) {
        return new Response(JSON.stringify({ id: "Q1", qrString: '{"TYP":20,"v":{"DEV":"1"},"ic":{"IDC":"x","SER":1},"CRY":"y"}' }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    });
    const paymentId = await startCodi(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.anaP,
      amountCents: 100,
      intent: "pay",
    });
    const sent = await repo.payment(paymentId);
    expect(sent?.bankAccountId).toBeNull();
    expect(bodies.every((body) => !body || typeof body !== "object" || !("bankAccountId" in body))).toBe(true);
  });

  it("en live manda bankAccountId cuando la CLABE ya está activa", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    const ana = await repo.profile(IDS.ana);
    if (!vale || !ana) throw new Error("falta la semilla");
    await repo.updateProfile(ana.id, { peyBankAccountId: "ba_real", codiStatus: "active" });
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-key";
    const bodies: { bankAccountId?: string }[] = [];
    setPeyFetcher(async (_input, init) => {
      const url = String(_input);
      if (init?.body) bodies.push(JSON.parse(String(init.body)));
      if (url.endsWith("/codi/pn")) return new Response(JSON.stringify({ transactionId: "T2", codiId: "C2" }), { status: 200 });
      if (url.endsWith("/codi/qr")) {
        return new Response(JSON.stringify({ id: "Q2", qrString: '{"TYP":20,"v":{"DEV":"1"},"ic":{"IDC":"x","SER":1},"CRY":"y"}' }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    });
    const paymentId = await startCodi(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.anaP,
      amountCents: 100,
      intent: "pay",
    });
    expect((await repo.payment(paymentId))?.bankAccountId).toBe("ba_real");
    expect(bodies.some((body) => body.bankAccountId === "ba_real")).toBe(true);
  });

  it("ignora el webhook si no hay secreto configurado", async () => {
    process.env.PEY_MODE = "live";
    delete process.env.PEY_WEBHOOK_SECRET;
    const outcome = await applyWebhook("{}", new Headers());
    expect(outcome).toEqual({ status: 200, body: { result: "ignored" } });
  });

  it("en live marca pagado un cobro que solo tiene QR", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    if (!vale) throw new Error("falta la semilla");
    const paymentId = await startCodi(vale, {
      groupId: IDS.oaxaca,
      debtorPersonId: IDS.valeP,
      creditorPersonId: IDS.anaP,
      amountCents: 100,
      intent: "pay",
    });
    const sent = await repo.payment(paymentId);
    if (!sent) throw new Error("falta el cobro");
    sent.peyTransactionId = null;
    sent.peyQrId = "qr_live_1";
    await repo.updatePayment(sent);
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-key";
    setPeyFetcher(async (input) => {
      const url = String(input);
      if (url.includes("/transaction/codi/qr/")) {
        return new Response(JSON.stringify({ items: [{ id: "tx_paid", status: "PAID", amount: 0.01, metadata: { trackingKey: "clave" } }] }), {
          status: 200,
        });
      }
      return new Response("{}", { status: 404 });
    });
    const view = await paymentView(vale, paymentId);
    expect(view.payment.status).toBe("paid");
    expect(view.payment.trackingKey).toBe("clave");
  });
});
