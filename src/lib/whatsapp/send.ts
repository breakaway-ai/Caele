import { whatsAppConfig } from "@/lib/env";
import { toWaId } from "@/lib/domain/phone";
import { db } from "@/lib/service/common";

export async function notify(phone10: string, body: string) {
  await db().insertMessage({
    id: crypto.randomUUID(),
    phone10,
    direction: "out",
    body,
    waMessageId: null,
    createdAt: new Date().toISOString(),
  });
  const config = whatsAppConfig();
  if (!config) return;
  const res = await fetch(
    `https://graph.facebook.com/${config.graphVersion}/${encodeURIComponent(config.phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toWaId(phone10),
        type: "text",
        text: { body },
      }),
      signal: AbortSignal.timeout(15_000),
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error("[whatsapp] no se pudo enviar", res.status, text.slice(0, 300));
  }
}
