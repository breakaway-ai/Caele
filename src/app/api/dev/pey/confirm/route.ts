import { timingSafeEqual } from "node:crypto";
import { peyMockSecret, peyMode } from "@/lib/env";
import { simulatePayment } from "@/lib/service/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(header: string | null): boolean {
  const expected = peyMockSecret();
  if (!expected || !header) return false;
  const given = Buffer.from(header);
  const want = Buffer.from(expected);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Mock-only. Signs a pey webhook for a payment and runs the real handler. */
export async function POST(request: Request) {
  if (peyMode() !== "mock") return Response.json({ error: "not found" }, { status: 404 });
  if (!authorized(request.headers.get("x-pey-mock-secret"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { paymentId?: string; transferId?: string } | null;
  const paymentId = body?.paymentId ?? body?.transferId;
  if (!paymentId) return Response.json({ error: "falta paymentId" }, { status: 400 });
  await simulatePayment(paymentId);
  return Response.json({ ok: true });
}
