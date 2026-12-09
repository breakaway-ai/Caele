import { Webhook } from "standardwebhooks";
import { pesosToCents } from "@/lib/domain/money";
import { requirePeyWebhookSecret } from "@/lib/env";

export type PeyEvent = {
  webhookId: string;
  type: string;
  transactionId?: string;
  codiQrId?: string;
  bankAccountId?: string;
  transferId?: string;
  amountCents?: number;
  trackingKey?: string;
  raw: unknown;
};

export type WebhookCharge = {
  id: string;
  status: "pending" | "sent" | "paid" | "expired" | "failed" | "blocked_account";
  chargeCents: number;
};

export type WebhookRepo = {
  /** Returns false when this webhook id was already stored. */
  recordEvent(event: PeyEvent): Promise<boolean>;
  forgetEvent(webhookId: string): Promise<void>;
  noteEvent(webhookId: string, note: string): Promise<void>;
  findByTransaction(transactionId: string): Promise<WebhookCharge | null>;
  findByQr(qrId: string): Promise<WebhookCharge | null>;
  findByTransfer(transferId: string): Promise<WebhookCharge | null>;
  markBankActive(bankAccountId: string): Promise<void>;
};

export type PeyEventResult =
  | "paid"
  | "duplicate"
  | "extra_payment"
  | "unknown_charge"
  | "amount_mismatch"
  | "account_active"
  | "ignored";

export type PeyWebhookDeps = {
  /** Idempotent. "already_paid" means the transfer was paid by another event. */
  markPaid: (
    chargeId: string,
    info: { transactionId?: string; amountCents?: number; trackingKey?: string },
  ) => Promise<"paid" | "already_paid">;
  repo: WebhookRepo;
};

const PUSH_PAID = "codi.pn.payment_received";
const QR_PAID = "codi.qr.payment_received";
const BANK_UPDATED = "bank.account.updated";

const str = (value: unknown) => (typeof value === "string" && value.length > 0 ? value : undefined);

export function verifyPeyWebhook(rawBody: string, headers: Headers, secret = requirePeyWebhookSecret()): PeyEvent {
  const webhookId = headers.get("webhook-id");
  if (!webhookId) throw new Error("Falta la cabecera webhook-id");
  const payload = new Webhook(secret).verify(rawBody, {
    "webhook-id": webhookId,
    "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
    "webhook-signature": headers.get("webhook-signature") ?? "",
  }) as Record<string, unknown> | null;
  const data = payload && typeof payload === "object" ? payload : {};
  const metadata = data.metadata && typeof data.metadata === "object" ? (data.metadata as Record<string, unknown>) : {};
  const external =
    metadata.externalMetadata && typeof metadata.externalMetadata === "object"
      ? (metadata.externalMetadata as Record<string, unknown>)
      : {};
  return {
    webhookId,
    type: str(data.type) ?? "unknown",
    transactionId: str(data.transactionId),
    codiQrId: str(data.codiQrId),
    bankAccountId: str(data.bankAccountId),
    transferId: str(external.transferId) ?? str(external.paymentId),
    amountCents: typeof data.amount === "number" ? pesosToCents(data.amount) : undefined,
    trackingKey: str(metadata.trackingKey),
    raw: payload,
  };
}

/**
 * Applies one pey notification. Each webhook id is processed once.
 * If marking the charge fails, the event is forgotten so pey's retry is a clean attempt.
 * A payment that arrives after expiry is still credited: the money did move.
 */
export async function handlePeyEvent(event: PeyEvent, deps: PeyWebhookDeps): Promise<PeyEventResult> {
  if (!(await deps.repo.recordEvent(event))) return "duplicate";

  const settle = async (result: Exclude<PeyEventResult, "paid" | "duplicate">) => {
    await deps.repo.noteEvent(event.webhookId, result);
    return result;
  };

  try {
    if (event.type === BANK_UPDATED && event.bankAccountId) {
      await deps.repo.markBankActive(event.bankAccountId);
      return "account_active";
    }
    if (event.type !== PUSH_PAID && event.type !== QR_PAID) return await settle("ignored");

    const charge =
      (event.type === QR_PAID && event.codiQrId ? await deps.repo.findByQr(event.codiQrId) : null) ??
      (event.transactionId ? await deps.repo.findByTransaction(event.transactionId) : null) ??
      (event.transferId ? await deps.repo.findByTransfer(event.transferId) : null);

    if (!charge) return await settle("unknown_charge");
    if (charge.status === "paid") return await settle("extra_payment");
    if (event.amountCents === undefined || event.amountCents < charge.chargeCents) {
      return await settle("amount_mismatch");
    }
    const marked = await deps.markPaid(charge.id, {
      transactionId: event.transactionId,
      amountCents: event.amountCents,
      trackingKey: event.trackingKey,
    });
    if (marked === "already_paid") return await settle("extra_payment");
    return "paid";
  } catch (error) {
    await deps.repo.forgetEvent(event.webhookId).catch(() => {});
    throw error;
  }
}
