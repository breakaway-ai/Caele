import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import { notify, notifyProactive } from "./send";
import { approvalNotice } from "./templates";

const notice = approvalNotice({
  proposerName: "Vale",
  groupName: "Viaje a Oaxaca",
  balanceLine: "Le debes $450.00 a Ana.",
  approveUrl: "https://caele-gamma.vercel.app/app/g/g1/resolucion/s1",
});

describe("envío de WhatsApp", () => {
  let dir: string;
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const env = { ...process.env };

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "caele-wa-"));
    setRepo(new MockRepo(path.join(dir, "caele.json")));
    calls.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown> });
        return new Response(JSON.stringify({ messages: [{ id: "wamid.1" }] }), { status: 200 });
      }),
    );
  });

  afterEach(async () => {
    process.env = { ...env };
    vi.unstubAllGlobals();
    setRepo(null);
    await rm(dir, { recursive: true, force: true });
  });

  it("en mock guarda el texto y no llama a Graph", async () => {
    process.env.WHATSAPP_MODE = "mock";
    const result = await notifyProactive("5500000004", notice);
    expect(result).toEqual({ ok: true, channel: "mock", template: "caele_aprobacion", error: null });
    expect(calls).toHaveLength(0);
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    const messages = await repo.messages("5500000004", 5);
    expect(messages.some((message) => message.direction === "out" && message.body.includes("responde apruebo"))).toBe(
      true,
    );
  });

  it("en vivo y sin mensaje previo manda la plantilla", async () => {
    live();
    const result = await notifyProactive("5500000004", notice);
    expect(result.ok).toBe(true);
    expect(result.channel).toBe("template");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toContain("/123456/messages");
    expect(calls[0]?.body.type).toBe("template");
    const template = calls[0]?.body.template as { name: string; language: { code: string } };
    expect(template.name).toBe("caele_aprobacion");
    expect(template.language).toEqual({ code: "es_MX" });
    expect(calls[0]?.body.to).toBe("525500000004");
  });

  it("en vivo y dentro de la ventana manda texto libre", async () => {
    live();
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    await repo.insertMessage({
      id: "in-1",
      phone10: "5500000004",
      direction: "in",
      body: "hola",
      waMessageId: "wamid.in",
      createdAt: new Date().toISOString(),
    });
    const result = await notifyProactive("5500000004", notice);
    expect(result).toEqual({ ok: true, channel: "text", template: "caele_aprobacion", error: null });
    expect(calls[0]?.body.type).toBe("text");
    expect((calls[0]?.body.text as { body: string }).body).toContain("responde apruebo");
  });

  it("reintenta con plantilla cuando el texto recibe 131047", async () => {
    live();
    const repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    await repo.insertMessage({
      id: "in-1",
      phone10: "5500000004",
      direction: "in",
      body: "hola",
      waMessageId: "wamid.in",
      createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        calls.push({ url, body });
        if (body.type === "text") {
          return new Response(
            JSON.stringify({ error: { message: "Re-engagement message", code: 131047, error_data: { details: "24 hours" } } }),
            { status: 400 },
          );
        }
        return new Response(JSON.stringify({ messages: [{ id: "wamid.2" }] }), { status: 200 });
      }),
    );
    const result = await notifyProactive("5500000004", notice);
    expect(result).toEqual({ ok: true, channel: "template", template: "caele_aprobacion", error: null });
    expect(calls.map((call) => call.body.type)).toEqual(["text", "template"]);
  });

  it("si la plantilla falla, lo reporta y no truena", async () => {
    live();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown> });
        return new Response(
          JSON.stringify({ error: { message: "Template name does not exist in the translation", code: 132001 } }),
          { status: 404 },
        );
      }),
    );
    const result = await notifyProactive("5500000004", notice);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.channel).toBe("failed");
      expect(result.error).toContain("132001");
    }
  });

  it("una respuesta del bot sale como texto aunque no haya ventana", async () => {
    live();
    const result = await notify("5500000004", "Puedo anotar un gasto.");
    expect(result.channel).toBe("text");
    expect(calls[0]?.body.type).toBe("text");
  });
});

function live() {
  process.env.WHATSAPP_MODE = "live";
  process.env.WHATSAPP_TOKEN = "test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
  delete process.env.WHATSAPP_TEMPLATE_APROBACION;
  delete process.env.WHATSAPP_TEMPLATE_LANGUAGE;
}
