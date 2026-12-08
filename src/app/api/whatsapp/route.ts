import { after } from "next/server";
import { whatsAppConfig, whatsAppMode } from "@/lib/env";
import { handleChat } from "@/lib/service/chat";
import { parseInbound, verifyMetaSignature } from "@/lib/whatsapp/inbound";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (params.get("hub.mode") === "subscribe" && token && params.get("hub.verify_token") === token) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  if (whatsAppMode() !== "live") return Response.json({ error: "webhook apagado en modo mock" }, { status: 404 });
  const raw = await request.text();
  if (!verifyMetaSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ ok: true });
  }
  const messages = parseInbound(payload);
  after(async () => {
    for (const message of messages) {
      try {
        const imageBase64 = message.imageId ? await downloadImage(message.imageId) : null;
        await handleChat({
          phone10: message.phone10,
          text: message.text ?? "",
          waMessageId: message.waMessageId,
          imageBase64: imageBase64 ?? undefined,
        });
      } catch (error) {
        console.error("[whatsapp] el bot falló", message.waMessageId, error);
      }
    }
  });
  return Response.json({ ok: true });
}

async function downloadImage(mediaId: string): Promise<string | null> {
  const config = whatsAppConfig();
  if (!config) return null;
  const meta = await fetch(`https://graph.facebook.com/${config.graphVersion}/${mediaId}`, {
    headers: { Authorization: `Bearer ${config.token}` },
  });
  if (!meta.ok) return null;
  const body = (await meta.json()) as { url?: string };
  if (!body.url) return null;
  const file = await fetch(body.url, { headers: { Authorization: `Bearer ${config.token}` } });
  if (!file.ok) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = file.headers.get("content-type") ?? "image/jpeg";
  return `data:${type};base64,${bytes.toString("base64")}`;
}
