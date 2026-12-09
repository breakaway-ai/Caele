import { peyMode } from "@/lib/env";
import { simulatePayment } from "@/lib/service/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Mock-only. Signs a pey webhook for a payment and runs the real handler. */
export async function POST(request: Request) {
  if (peyMode() !== "mock") return Response.json({ error: "solo en PEY_MODE=mock" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { paymentId?: string; transferId?: string } | null;
  const paymentId = body?.paymentId ?? body?.transferId;
  if (!paymentId) return Response.json({ error: "falta paymentId" }, { status: 400 });
  await simulatePayment(paymentId);
  return Response.json({ ok: true });
}
