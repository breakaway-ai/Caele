import { createHmac, timingSafeEqual } from "node:crypto";
import { metaAppSecret } from "@/lib/env";
import { toPhone10 } from "@/lib/domain/phone";

export type InboundMessage = {
  waId: string;
  phone10: string;
  profileName: string | null;
  waMessageId: string;
  kind: "text" | "image" | "other";
  text: string | null;
  imageId: string | null;
};

const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);

/** Pulls customer texts and images out of a Meta webhook body. Statuses yield nothing. */
export function parseInbound(payload: unknown): InboundMessage[] {
  const out: InboundMessage[] = [];
  for (const entry of arr(obj(payload).entry)) {
    for (const change of arr(obj(entry).changes)) {
      const value = obj(obj(change).value);
      const names = new Map<string, string>();
      for (const contact of arr(value.contacts)) {
        const waId = str(obj(contact).wa_id);
        const name = str(obj(obj(contact).profile).name);
        if (waId && name) names.set(waId, name);
      }
      for (const raw of arr(value.messages)) {
        const message = obj(raw);
        const waId = str(message.from);
        const waMessageId = str(message.id);
        if (!waId || !waMessageId) continue;
        const phone10 = toPhone10(waId, "whatsapp");
        if (!phone10) continue;
        if (message.type === "text" || message.type === "button") {
          const button = obj(message.button);
          const text = message.type === "text" ? str(obj(message.text).body) : str(button.text) ?? str(button.payload);
          out.push({ waId, phone10, profileName: names.get(waId) ?? null, waMessageId, kind: "text", text, imageId: null });
        } else if (message.type === "interactive") {
          const interactive = obj(message.interactive);
          const buttonReply = obj(interactive.button_reply);
          const listReply = obj(interactive.list_reply);
          const text = str(buttonReply.title) ?? str(buttonReply.id) ?? str(listReply.title) ?? str(listReply.id);
          out.push({ waId, phone10, profileName: names.get(waId) ?? null, waMessageId, kind: "text", text, imageId: null });
        } else if (message.type === "image") {
          out.push({
            waId,
            phone10,
            profileName: names.get(waId) ?? null,
            waMessageId,
            kind: "image",
            text: str(obj(message.image).caption),
            imageId: str(obj(message.image).id),
          });
        }
      }
    }
  }
  return out;
}

export function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = metaAppSecret();
  if (!secret || !signatureHeader?.startsWith("sha256=")) return false;
  const given = Buffer.from(signatureHeader.slice("sha256=".length), "hex");
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest();
  return given.length === expected.length && timingSafeEqual(given, expected);
}
