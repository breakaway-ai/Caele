import { afterEach, describe, expect, it, vi } from "vitest";
import { createPush, createQr, getQrTransactions, getTransaction, MOCK_QR_PNG_BASE64, PeyError, setPeyFetcher } from "./client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  setPeyFetcher(fn);
  return fn;
}

function lastCall(fn: ReturnType<typeof mockFetch>) {
  const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
  return { url, init, body: init.body ? JSON.parse(String(init.body)) : undefined };
}

afterEach(() => {
  setPeyFetcher(null);
  delete process.env.PEY_MODE;
  delete process.env.PEY_API_KEY;
});

describe("createPush", () => {
  it("posts the charge in pesos with the bearer key", async () => {
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-pey-key";
    const fn = mockFetch(200, { transactionId: "T1", codiId: "12345678901234567890" });
    const result = await createPush({
      amountCents: 1,
      phone10: "5512345678",
      concept: "Caele demo",
      numRef: "7",
      metadata: { paymentId: "p1" },
    });
    expect(result).toEqual({ transactionId: "T1", codiId: "12345678901234567890" });
    const { url, init, body } = lastCall(fn);
    expect(url).toBe("https://api.pey.mx/codi/pn");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-pey-key");
    expect(body.amount).toBe(0.01);
    expect(body.phoneNumber).toBe("5512345678");
    expect(body.expiration).toBe(360);
  });

  it("invents a charge and does not call pey in mock mode", async () => {
    process.env.PEY_MODE = "mock";
    const fn = mockFetch(500, {});
    const result = await createPush({
      amountCents: 100,
      phone10: "5512345678",
      concept: "c",
      numRef: "1",
      metadata: {},
    });
    expect(fn).not.toHaveBeenCalled();
    expect(result.transactionId).toMatch(/^mock_pn_/);
  });

  it("throws PeyError without logging the full phone", async () => {
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-pey-key";
    mockFetch(400, { error: { type: "INVALID_AMOUNT", message: "Amount must be a number greater than 0" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = await createPush({
      amountCents: 0,
      phone10: "5512345678",
      concept: "c",
      numRef: "1",
      metadata: {},
    }).catch((error) => error);
    expect(err).toBeInstanceOf(PeyError);
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("INVALID_AMOUNT"), expect.objectContaining({ phoneNumber: "***5678" }));
    spy.mockRestore();
  });
});

describe("createQr", () => {
  it("asks for a 6 minute QR with an image", async () => {
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-pey-key";
    const fn = mockFetch(201, { id: "Q1", qrString: "{}", qrImage: "aGVsbG8=" });
    const result = await createQr({ amountCents: 8500, concept: "c", numRef: "9", metadata: { paymentId: "p1" } });
    expect(result).toEqual({ qrId: "Q1", qrImageBase64: "aGVsbG8=", qrString: "{}" });
    expect(lastCall(fn).url).toBe("https://api.pey.mx/codi/qr");
    expect(lastCall(fn).body.generateImage).toBe(true);
    expect(lastCall(fn).body.expiration).toBe(360);
  });

  it("returns a placeholder image in mock mode", async () => {
    process.env.PEY_MODE = "mock";
    const fn = mockFetch(500, {});
    const result = await createQr({ amountCents: 100, concept: "c", numRef: "1", metadata: {} });
    expect(fn).not.toHaveBeenCalled();
    expect(result.qrId).toMatch(/^mock_qr_/);
    expect(result.qrImageBase64).toBe(MOCK_QR_PNG_BASE64);
  });
});

describe("getTransaction and getQrTransactions", () => {
  it("reads a paid transaction", async () => {
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-pey-key";
    const fn = mockFetch(200, { id: "T1", status: "PAID", amount: 0.01, metadata: { trackingKey: "k" } });
    expect(await getTransaction("T1")).toEqual({ id: "T1", status: "PAID", amountCents: 1, trackingKey: "k" });
    expect(lastCall(fn).url).toBe("https://api.pey.mx/transaction/T1");
  });

  it("reads payments of a CoDi QR", async () => {
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-pey-key";
    const fn = mockFetch(200, { items: [{ id: "TX1", status: "PAID", amount: 0.01, metadata: { trackingKey: "abc" } }] });
    expect(await getQrTransactions("QR1")).toEqual([{ id: "TX1", status: "PAID", amountCents: 1, trackingKey: "abc" }]);
    expect(lastCall(fn).url).toBe("https://api.pey.mx/transaction/codi/qr/QR1");
  });
});
