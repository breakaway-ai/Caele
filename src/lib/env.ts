export type DataMode = "mock" | "supabase";
export type PeyMode = "live" | "mock";
export type WhatsAppMode = "live" | "mock";

function present(key: string): string | undefined {
  const value = process.env[key];
  return value && value.length > 0 ? value : undefined;
}

export function dataMode(): DataMode {
  return present("DATA_MODE") === "supabase" ? "supabase" : "mock";
}

export function peyMode(): PeyMode {
  return present("PEY_MODE") === "live" ? "live" : "mock";
}

export function whatsAppMode(): WhatsAppMode {
  return present("WHATSAPP_MODE") === "live" ? "live" : "mock";
}

export function sessionSecret(): string {
  return present("SESSION_SECRET") ?? "dev-only-caele-session";
}

export function appUrl(): string {
  const configured = present("APP_URL")?.replace(/\/$/, "");
  if (configured && !configured.includes("localhost")) return configured;
  const vercel = present("VERCEL_PROJECT_PRODUCTION_URL");
  if (vercel) return `https://${vercel}`;
  return configured ?? "http://localhost:3000";
}

/** Centavos actually sent to pey. Unset means the real debt. */
export function demoChargeCents(): number | null {
  const raw = present("DEMO_CHARGE_CENTS");
  if (!raw) return null;
  const cents = Number(raw);
  if (!Number.isInteger(cents) || cents <= 0) {
    throw new Error("DEMO_CHARGE_CENTS tiene que ser un entero de centavos mayor a cero.");
  }
  return cents;
}

export function chargeAmountCents(socialCents: number): number {
  return demoChargeCents() ?? socialCents;
}

export function aiModel(): string | null {
  if (!present("AI_GATEWAY_API_KEY")) return null;
  return present("AI_GATEWAY_MODEL") ?? "anthropic/claude-sonnet-5.5";
}

export function requirePeyApiKey(): string {
  const key = present("PEY_API_KEY");
  if (!key) throw new Error("Falta PEY_API_KEY.");
  return key;
}

export function requirePeyWebhookSecret(): string {
  const secret = present("PEY_WEBHOOK_SECRET");
  if (!secret) throw new Error("Falta PEY_WEBHOOK_SECRET.");
  return secret;
}

export function requireSupabase() {
  const url = present("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = present("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const serviceRoleKey = present("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY.");
  }
  return { url, anonKey, serviceRoleKey };
}

export function whatsAppConfig(): {
  token: string;
  phoneNumberId: string;
  graphVersion: string;
} | null {
  if (whatsAppMode() !== "live") return null;
  const token = present("WHATSAPP_TOKEN");
  const phoneNumberId = present("WHATSAPP_PHONE_NUMBER_ID");
  if (!token || !phoneNumberId) return null;
  return {
    token,
    phoneNumberId,
    graphVersion: present("WHATSAPP_GRAPH_VERSION") ?? "v25.0",
  };
}

export function metaAppSecret(): string | null {
  return present("WHATSAPP_APP_SECRET") ?? present("META_APP_SECRET") ?? null;
}
