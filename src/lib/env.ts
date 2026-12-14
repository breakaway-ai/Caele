export type DataMode = "mock" | "supabase";
export type PeyMode = "live" | "mock";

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

const MOCK_WEBHOOK_SECRET = "whsec_dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMDAwMQ==";

/** Null in live mode when the webhook is not configured. Mock keeps a local test secret. */
export function peyWebhookSecret(): string | null {
  const secret = present("PEY_WEBHOOK_SECRET");
  if (secret) return secret;
  if (peyMode() === "mock") return MOCK_WEBHOOK_SECRET;
  return null;
}

export function requirePeyWebhookSecret(): string {
  const secret = peyWebhookSecret();
  if (secret) return secret;
  throw new Error("Falta PEY_WEBHOOK_SECRET.");
}

/** Bearer secret for /api/cron/clabe-status. Empty means the route answers 503. */
export function cronSecret(): string | null {
  return present("CRON_SECRET") ?? null;
}

/** Header secret for POST /api/dev/pey/confirm. Empty means the route stays closed. */
export function peyMockSecret(): string | null {
  return present("PEY_MOCK_SECRET") ?? null;
}

/** Public project URL and anon key. Enough to read the session. */
export function requireSupabaseAuth() {
  const url = present("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = present("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!url || !anonKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  return { url, anonKey };
}

/**
 * Service role, for server writes. Call this only while handling a request:
 * Preview builds do not have the key, and reading it during prerender fails the build.
 */
export function requireSupabase() {
  const { url, anonKey } = requireSupabaseAuth();
  const serviceRoleKey = present("SUPABASE_SERVICE_ROLE_KEY");
  if (!serviceRoleKey) {
    throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY. El servidor la necesita para leer y escribir los datos.");
  }
  return { url, anonKey, serviceRoleKey };
}
