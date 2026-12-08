import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { IDS } from "@/lib/data/seed";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import { handleChat } from "./chat";
import { approveByPhone, proposeSettlement, settlementView, simulatePayment } from "./settlements";

const SECRET = "whsec_dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMDAwMQ==";

describe("resolución CoDi en mock", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "caele-"));
    process.env.PEY_MODE = "mock";
    process.env.PEY_WEBHOOK_SECRET = SECRET;
    process.env.DEMO_CHARGE_CENTS = "1";
    process.env.WHATSAPP_MODE = "mock";
    setRepo(new MockRepo(path.join(dir, "caele.json")));
  });

  afterEach(async () => {
    setRepo(null);
    await rm(dir, { recursive: true, force: true });
  });

  it("cobra en centavos de demo y marca pagado solo una vez", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    const ana = await repo.profile(IDS.ana);
    const luis = await repo.profile(IDS.luis);
    if (!vale || !ana || !luis) throw new Error("falta la semilla");

    const id = await proposeSettlement(vale, IDS.oaxaca);
    await approveByPhone("5500000002");
    await approveByPhone("5500000003");
    await approveByPhone("5500000004");

    const open = await settlementView(vale, id);
    expect(open.settlement.status).toBe("collecting");
    expect(open.transfers.every((transfer) => transfer.status === "sent")).toBe(true);
    expect(open.transfers.every((transfer) => transfer.chargeCents === 1)).toBe(true);
    expect(open.transfers[0]?.amountCents).toBeGreaterThan(1);

    for (const transfer of open.transfers) {
      await simulatePayment(transfer.id);
      await simulatePayment(transfer.id);
    }
    const done = await settlementView(ana, id);
    expect(done.settlement.status).toBe("settled");
    expect(done.transfers.every((transfer) => transfer.status === "paid")).toBe(true);
    const sofi = await repo.messages("5500000004", 20);
    expect(sofi.some((message) => message.body.includes("apruebo") || message.direction === "out")).toBe(true);
    expect(open.approvals.find((approval) => approval.phone10 === "5500000004")?.notifyStatus).toBe("mock");
    expect(open.approvals.find((approval) => approval.phone10 === "5500000004")?.notifyError).toBeNull();
  });

  it("acepta Apruebo, el texto del botón de la plantilla", async () => {
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const vale = await repo.profile(IDS.vale);
    if (!vale) throw new Error("falta la semilla");
    await proposeSettlement(vale, IDS.oaxaca);
    const reply = await handleChat({ phone10: "5500000004", text: "Apruebo" });
    expect(reply).toContain("aprobaste");
  });
});
