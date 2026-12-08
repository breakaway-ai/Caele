import { describe, expect, it } from "vitest";
import { signedPaymentRequest } from "./sign";
import { handlePeyEvent, verifyPeyWebhook, type PeyEvent, type WebhookCharge, type WebhookRepo } from "./webhook";

const SECRET = "whsec_dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMDAwMQ==";

function memoryRepo(charges: WebhookCharge[] = [], by: Partial<Record<"tx" | "qr" | "id", string>> = {}) {
  const events = new Map<string, { note?: string }>();
  const activated: string[] = [];
  const repo: WebhookRepo = {
    async recordEvent(event) {
      if (events.has(event.webhookId)) return false;
      events.set(event.webhookId, {});
      return true;
    },
    async forgetEvent(webhookId) {
      events.delete(webhookId);
    },
    async noteEvent(webhookId, note) {
      events.set(webhookId, { note });
    },
    async findByTransaction(transactionId) {
      return transactionId === by.tx ? (charges[0] ?? null) : null;
    },
    async findByQr(qrId) {
      return qrId === by.qr ? (charges[0] ?? null) : null;
    },
    async findByTransfer(transferId) {
      return transferId === by.id ? (charges[0] ?? null) : null;
    },
    async markBankActive(bankAccountId) {
      activated.push(bankAccountId);
    },
  };
  return { repo, events, activated };
}

async function eventFrom(charge: Parameters<typeof signedPaymentRequest>[0], webhookId?: string): Promise<PeyEvent> {
  const request = signedPaymentRequest(charge, SECRET, webhookId);
  return verifyPeyWebhook(await request.text(), request.headers, SECRET);
}

describe("pey webhooks", () => {
  it("rejects a body that does not match the signature", async () => {
    const request = signedPaymentRequest(
      { kind: "pn", transactionId: "01PAY", qrId: null, amountCents: 100 },
      SECRET,
    );
    const headers = request.headers;
    expect(() => verifyPeyWebhook('{"type":"codi.pn.payment_received","amount":999}', headers, SECRET)).toThrow();
  });

  it("marks a push payment once and ignores the redelivery", async () => {
    const charge: WebhookCharge = { id: "t1", status: "sent", chargeCents: 100 };
    const { repo } = memoryRepo([charge], { tx: "01PAY" });
    let paid = 0;
    const event = await eventFrom({ kind: "pn", transactionId: "01PAY", qrId: null, amountCents: 100 }, "msg_1");
    const deps = {
      repo,
      markPaid: async () => {
        paid += 1;
        charge.status = "paid";
        return "paid" as const;
      },
    };
    expect(await handlePeyEvent(event, deps)).toBe("paid");
    expect(await handlePeyEvent(event, deps)).toBe("duplicate");
    expect(paid).toBe(1);
  });

  it("does not mark a payment that is short, and flags a second payment on a paid QR", async () => {
    const charge: WebhookCharge = { id: "t1", status: "sent", chargeCents: 15000 };
    const { repo, events } = memoryRepo([charge], { qr: "qr_1" });
    const short = await eventFrom(
      { kind: "qr", transactionId: "txshort", qrId: "qr_1", amountCents: 100 },
      "msg_short",
    );
    expect(await handlePeyEvent(short, { repo, markPaid: async () => "paid" })).toBe("amount_mismatch");
    expect(events.get("msg_short")?.note).toBe("amount_mismatch");

    charge.status = "paid";
    const extra = await eventFrom(
      { kind: "qr", transactionId: "txextra", qrId: "qr_1", amountCents: 15000 },
      "msg_extra",
    );
    expect(await handlePeyEvent(extra, { repo, markPaid: async () => "paid" })).toBe("extra_payment");
  });

  it("forgets the event when marking the payment throws, so pey can retry", async () => {
    const { repo, events } = memoryRepo([{ id: "t1", status: "sent", chargeCents: 50 }], { tx: "01PAY" });
    const event = await eventFrom({ kind: "pn", transactionId: "01PAY", qrId: null, amountCents: 50 }, "msg_boom");
    await expect(
      handlePeyEvent(event, {
        repo,
        markPaid: async () => {
          throw new Error("db");
        },
      }),
    ).rejects.toThrow("db");
    expect(events.has("msg_boom")).toBe(false);
  });

  it("activates a bank account from bank.account.updated", async () => {
    const { repo, activated } = memoryRepo();
    const body = JSON.stringify({
      type: "bank.account.updated",
      bankAccountId: "01BANK",
      codiStatus: "ACTIVE",
    });
    const id = "msg_bank";
    const now = new Date();
    const { Webhook } = await import("standardwebhooks");
    const headers = new Headers({
      "webhook-id": id,
      "webhook-timestamp": String(Math.floor(now.getTime() / 1000)),
      "webhook-signature": new Webhook(SECRET).sign(id, now, body),
    });
    const event = verifyPeyWebhook(body, headers, SECRET);
    expect(await handlePeyEvent(event, { repo, markPaid: async () => "paid" })).toBe("account_active");
    expect(activated).toEqual(["01BANK"]);
  });
});
