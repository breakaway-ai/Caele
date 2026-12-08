import { toWaId } from "@/lib/domain/phone";
import { whatsAppConfig, whatsAppMode } from "@/lib/env";
import { db } from "@/lib/service/common";
import {
  deliveryChannel,
  parseGraphError,
  templateLanguage,
  templateSendPayload,
  textSendPayload,
  type ProactiveNotice,
} from "./templates";

export type NotifyResult =
  | { ok: true; channel: "mock" | "text" | "template"; template: string | null; error: null }
  | { ok: false; channel: "failed"; template: string | null; error: string };

type Outbound = {
  text: string;
  templateName: string | null;
  parameters: string[] | null;
};

/** Reply inside a conversation the person just opened. Always free-form text in live mode. */
export async function notify(phone10: string, body: string): Promise<NotifyResult> {
  return deliver(phone10, { text: body, templateName: null, parameters: null });
}

/**
 * Business-initiated message. Free-form text inside the 24h window, approved
 * template outside it. A 131047 on the text is retried once as a template.
 * Never throws: a failed WhatsApp must not roll back a settlement.
 */
export async function notifyProactive(phone10: string, notice: ProactiveNotice): Promise<NotifyResult> {
  try {
    return await deliver(phone10, {
      text: notice.text,
      templateName: notice.templateName,
      parameters: notice.parameters,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo enviar el aviso.";
    console.error("[whatsapp] el aviso falló", notice.templateName, phone10, message);
    return { ok: false, channel: "failed", template: notice.templateName, error: message };
  }
}

async function deliver(phone10: string, outbound: Outbound): Promise<NotifyResult> {
  await db().insertMessage({
    id: crypto.randomUUID(),
    phone10,
    direction: "out",
    body: outbound.text,
    waMessageId: null,
    createdAt: new Date().toISOString(),
  });
  if (whatsAppMode() !== "live") {
    return { ok: true, channel: "mock", template: outbound.templateName, error: null };
  }
  const config = whatsAppConfig();
  if (!config) {
    const error = "WHATSAPP_MODE=live pero faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_NUMBER_ID.";
    console.error("[whatsapp]", error);
    return { ok: false, channel: "failed", template: outbound.templateName, error };
  }
  const to = toWaId(phone10);
  const channel = outbound.templateName ? await channelFor(phone10) : "text";
  try {
    if (channel === "text") {
      const text = await postMessage(config, textSendPayload(to, outbound.text));
      if (text.ok) return { ok: true, channel: "text", template: outbound.templateName, error: null };
      if (text.code === 131047 && outbound.templateName && outbound.parameters) {
        console.warn(
          `[whatsapp] 131047 re-engagement para ${to}. Reintento con la plantilla ${outbound.templateName}.`,
        );
        return finishTemplate(config, to, outbound.templateName, outbound.parameters);
      }
      console.error(`[whatsapp] no se pudo enviar texto a ${to}: ${text.error}`);
      return { ok: false, channel: "failed", template: outbound.templateName, error: text.error };
    }
    return finishTemplate(config, to, outbound.templateName ?? "", outbound.parameters ?? []);
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo hablar con Graph.";
    console.error("[whatsapp] error de red", outbound.templateName, to, message);
    return { ok: false, channel: "failed", template: outbound.templateName, error: message };
  }
}

async function channelFor(phone10: string): Promise<"text" | "template"> {
  try {
    return deliveryChannel(await db().lastInboundAt(phone10));
  } catch (error) {
    console.error("[whatsapp] no se pudo leer la ventana de 24 h; se usa plantilla", phone10, error);
    return "template";
  }
}

async function finishTemplate(
  config: NonNullable<ReturnType<typeof whatsAppConfig>>,
  to: string,
  name: string,
  parameters: string[],
): Promise<NotifyResult> {
  const attempt = await postMessage(
    config,
    templateSendPayload({ to, name, language: templateLanguage(), parameters }),
  );
  if (attempt.ok) return { ok: true, channel: "template", template: name, error: null };
  console.error(`[whatsapp] no se pudo enviar la plantilla ${name} a ${to}: ${attempt.error}`);
  return { ok: false, channel: "failed", template: name, error: attempt.error };
}

async function postMessage(
  config: NonNullable<ReturnType<typeof whatsAppConfig>>,
  payload: unknown,
): Promise<{ ok: true; code: null; error: null } | { ok: false; code: number | null; error: string }> {
  const res = await fetch(
    `https://graph.facebook.com/${config.graphVersion}/${encodeURIComponent(config.phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    },
  );
  if (res.ok) return { ok: true, code: null, error: null };
  const raw = await res.text().catch(() => "");
  const parsed = parseGraphError(res.status, raw);
  return { ok: false, code: parsed.code, error: parsed.error };
}
