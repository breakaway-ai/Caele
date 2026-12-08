import { peyMode, requirePeyApiKey } from "@/lib/env";
import { centsToPesos, pesosToCents } from "@/lib/domain/money";

const BASE_URL = "https://api.pey.mx";
const TIMEOUT_MS = 15_000;

/** Shortest expiration pey accepts when one is set, in seconds. Settlements use 15 minutes. */
export const CHARGE_TTL_SECONDS = 900;

export class PeyError extends Error {
  readonly status: number;
  readonly type: string;
  readonly requestId: string | null;

  constructor(status: number, type: string, message: string, requestId: string | null) {
    super(message);
    this.name = "PeyError";
    this.status = status;
    this.type = type;
    this.requestId = requestId;
  }
}

export type ChargeParams = {
  amountCents: number;
  concept: string;
  numRef: string;
  metadata: Record<string, string>;
  bankAccountId?: string;
};

export const MOCK_QR_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

type Fetcher = typeof fetch;

let fetcher: Fetcher = fetch;

/** Tests inject a fake fetch. Production uses the global one. */
export function setPeyFetcher(next: Fetcher | null) {
  fetcher = next ?? fetch;
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetcher(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${requirePeyApiKey()}`,
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  if (!res.ok) {
    const error = (json as { error?: { type?: unknown; message?: unknown; requestId?: unknown } } | undefined)?.error;
    throw new PeyError(
      res.status,
      typeof error?.type === "string" ? error.type : "UNKNOWN",
      typeof error?.message === "string" ? error.message : `pey respondió ${res.status}`,
      typeof error?.requestId === "string" ? error.requestId : null,
    );
  }
  if (json === undefined) throw new PeyError(res.status, "INVALID_RESPONSE", "pey no devolvió JSON", null);
  return json as T;
}

export async function createPush(
  params: ChargeParams & { phone10: string },
): Promise<{ transactionId: string; codiId: string }> {
  if (peyMode() === "mock") {
    const transactionId = `mock_pn_${crypto.randomUUID().replace(/-/g, "")}`;
    return { transactionId, codiId: `00000000000000000000` };
  }
  return request("POST", "/codi/pn", {
    amount: centsToPesos(params.amountCents),
    phoneNumber: params.phone10,
    concept: params.concept,
    expiration: CHARGE_TTL_SECONDS,
    numRef: params.numRef,
    metadata: params.metadata,
    ...(params.bankAccountId ? { bankAccountId: params.bankAccountId } : {}),
  });
}

export async function createQr(
  params: ChargeParams,
): Promise<{ qrId: string; qrString: string; qrImageBase64: string | null }> {
  if (peyMode() === "mock") {
    return {
      qrId: `mock_qr_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`,
      qrString: "mock-codi-qr",
      qrImageBase64: MOCK_QR_PNG_BASE64,
    };
  }
  const res = await request<{ id: string; qrString: string; qrImage?: string | null }>("POST", "/codi/qr", {
    amount: centsToPesos(params.amountCents),
    concept: params.concept,
    expiration: CHARGE_TTL_SECONDS,
    numRef: params.numRef,
    generateImage: true,
    metadata: params.metadata,
    ...(params.bankAccountId ? { bankAccountId: params.bankAccountId } : {}),
  });
  return { qrId: res.id, qrString: res.qrString, qrImageBase64: res.qrImage ?? null };
}

export type PeyTransaction = {
  id: string;
  status: "PENDING" | "PAID";
  amountCents: number;
  trackingKey: string | null;
};

export async function getTransaction(id: string): Promise<PeyTransaction> {
  if (peyMode() === "mock") {
    return { id, status: "PENDING", amountCents: 0, trackingKey: null };
  }
  const res = await request<{
    id: string;
    status: "PENDING" | "PAID";
    amount: number;
    metadata?: { trackingKey?: string };
  }>("GET", `/transaction/${encodeURIComponent(id)}`);
  return {
    id: res.id,
    status: res.status,
    amountCents: pesosToCents(res.amount),
    trackingKey: res.metadata?.trackingKey ?? null,
  };
}

export type RegisteredAccount = { id: string; codiStatus: "PENDING" | "PROCESSING" | "ACTIVE" | "ERROR"; errorMessage?: string };

export async function registerBankAccount(input: {
  alias: string;
  name: string;
  clabe: string;
}): Promise<RegisteredAccount> {
  if (peyMode() === "mock") {
    return { id: `mock_ba_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`, codiStatus: "ACTIVE" };
  }
  const res = await request<{ id: string; codiStatus: RegisteredAccount["codiStatus"] }>("POST", "/bank-account", {
    alias: input.alias,
    name: input.name,
    clabe: input.clabe,
    entity: "PERSON",
  });
  return res;
}

export async function getBankAccount(id: string): Promise<RegisteredAccount> {
  if (peyMode() === "mock") return { id, codiStatus: "ACTIVE" };
  const res = await request<RegisteredAccount>("GET", `/bank-account/${encodeURIComponent(id)}`);
  return { id: res.id, codiStatus: res.codiStatus, errorMessage: res.errorMessage };
}
