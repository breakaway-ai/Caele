#!/usr/bin/env node
/**
 * Creates Cáele's UTILITY templates on the WhatsApp Business Account.
 *
 *   WHATSAPP_TOKEN=... WHATSAPP_BUSINESS_ACCOUNT_ID=... node scripts/create-whatsapp-templates.mjs
 *
 * Reads .env.local and .env when those variables are not already set.
 * --dry-run prints the Graph payloads and does not call Meta.
 * A template that already exists in that language is left as it is.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const stripTypes = process.execArgv.some((arg) => arg.includes("strip-types"));

if (!stripTypes) {
  const result = spawnSync(
    process.execPath,
    ["--experimental-strip-types", fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: "inherit" },
  );
  process.exit(result.status === null ? 1 : result.status);
}

loadEnv(resolve(root, ".env.local"));
loadEnv(resolve(root, ".env"));

const { templateCreatePayload, templateDefinitions } = await import("../src/lib/whatsapp/templates.ts");

const dryRun = process.argv.includes("--dry-run");
const token = process.env.WHATSAPP_TOKEN ?? "";
const wabaId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID ?? "";
const version = process.env.WHATSAPP_GRAPH_VERSION || "v25.0";

if (!dryRun && (!token || !wabaId)) {
  console.error("Faltan WHATSAPP_TOKEN y WHATSAPP_BUSINESS_ACCOUNT_ID.");
  process.exit(1);
}

const definitions = templateDefinitions(process.env);
let failed = 0;

for (const def of definitions) {
  const payload = templateCreatePayload(def);
  if (dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    continue;
  }
  const existing = await findExisting(version, wabaId, token, payload.name, payload.language);
  if (existing) {
    console.log(`${payload.name} (${payload.language}) ya existe con estado ${existing}. No se vuelve a crear.`);
    continue;
  }
  const url = `https://graph.facebook.com/${version}/${encodeURIComponent(wabaId)}/message_templates`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });
  const raw = await res.text();
  if (res.ok) {
    console.log(`creada ${payload.name} (${payload.language}): ${raw.slice(0, 300)}`);
    continue;
  }
  if (alreadyExists(raw)) {
    console.log(`${payload.name} (${payload.language}) ya existe: ${raw.slice(0, 240)}`);
    continue;
  }
  failed += 1;
  console.error(`falló ${payload.name} (${payload.language}): HTTP ${res.status} ${raw.slice(0, 500)}`);
}

if (!dryRun) {
  console.log(
    failed === 0
      ? "Listo. En WhatsApp Manager cada plantilla tiene que quedar en Approved antes de usarse."
      : `${failed} plantilla(s) no se pudieron crear.`,
  );
}
process.exit(failed === 0 ? 0 : 1);

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key || process.env[key] !== undefined) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

async function findExisting(version, wabaId, token, name, language) {
  const url = new URL(`https://graph.facebook.com/${version}/${encodeURIComponent(wabaId)}/message_templates`);
  url.searchParams.set("name", name);
  url.searchParams.set("language", language);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) return null;
  const body = await res.json().catch(() => ({}));
  const hit = Array.isArray(body.data)
    ? body.data.find((item) => item && item.name === name && item.language === language)
    : null;
  return hit ? String(hit.status ?? "EXISTENTE") : null;
}

function alreadyExists(raw) {
  return /already exists|already been|content in this language|ya existe/i.test(raw);
}
