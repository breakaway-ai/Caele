import { timingSafeEqual } from "node:crypto";
import { cronSecret } from "@/lib/env";
import { syncClabeStatuses } from "@/lib/service/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(header: string | null): "ok" | "unset" | "denied" {
  const expected = cronSecret();
  if (!expected) return "unset";
  const prefix = "Bearer ";
  if (!header?.startsWith(prefix)) return "denied";
  const given = Buffer.from(header.slice(prefix.length));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return "denied";
  return "ok";
}

async function handle(request: Request) {
  const auth = authorized(request.headers.get("authorization"));
  if (auth === "unset") return Response.json({ error: "CRON_SECRET no está configurado." }, { status: 503 });
  if (auth === "denied") return Response.json({ error: "No autorizado." }, { status: 401 });
  const counts = await syncClabeStatuses();
  return Response.json(counts);
}

export function GET(request: Request) {
  return handle(request);
}

export function POST(request: Request) {
  return handle(request);
}
