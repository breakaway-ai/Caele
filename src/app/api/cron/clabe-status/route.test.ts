import { afterEach, describe, expect, it } from "vitest";
import { GET, POST } from "./route";

const url = "http://localhost/api/cron/clabe-status";

afterEach(() => {
  delete process.env.CRON_SECRET;
  delete process.env.PEY_MODE;
});

describe("/api/cron/clabe-status", () => {
  it("responde 503 si no hay CRON_SECRET", async () => {
    delete process.env.CRON_SECRET;
    const res = await GET(new Request(url));
    expect(res.status).toBe(503);
  });

  it("responde 401 si el bearer no coincide", async () => {
    process.env.CRON_SECRET = "secreto-cron";
    const res = await POST(new Request(url, { method: "POST", headers: { authorization: "Bearer otro" } }));
    expect(res.status).toBe(401);
  });

  it("en mock no consulta a pey y devuelve ceros", async () => {
    process.env.CRON_SECRET = "secreto-cron";
    process.env.PEY_MODE = "mock";
    const res = await GET(new Request(url, { headers: { authorization: "Bearer secreto-cron" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ checked: 0, activated: 0, errored: 0 });
  });
});
