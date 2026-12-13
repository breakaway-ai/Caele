import { afterEach, describe, expect, it } from "vitest";
import { POST } from "./route";

const url = "http://localhost/api/dev/pey/confirm";

afterEach(() => {
  delete process.env.PEY_MODE;
  delete process.env.PEY_MOCK_SECRET;
});

describe("POST /api/dev/pey/confirm", () => {
  it("does not exist in live mode", async () => {
    process.env.PEY_MODE = "live";
    process.env.PEY_MOCK_SECRET = "solo-demo";
    const res = await POST(
      new Request(url, { method: "POST", headers: { "x-pey-mock-secret": "solo-demo" }, body: "{}" }),
    );
    expect(res.status).toBe(404);
  });

  it("refuses a mock call without the secret", async () => {
    process.env.PEY_MODE = "mock";
    process.env.PEY_MOCK_SECRET = "solo-demo";
    const res = await POST(new Request(url, { method: "POST", body: "{}" }));
    expect(res.status).toBe(401);
  });

  it("asks for a payment when the secret matches", async () => {
    process.env.PEY_MODE = "mock";
    process.env.PEY_MOCK_SECRET = "solo-demo";
    const res = await POST(
      new Request(url, {
        method: "POST",
        headers: { "x-pey-mock-secret": "solo-demo" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "falta paymentId" });
  });
});
