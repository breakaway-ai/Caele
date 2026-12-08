import { peyMode } from "@/lib/env";
import { db } from "@/lib/service/common";
import { simulatePayment } from "@/lib/service/settlements";

export const runtime = "nodejs";

/** Mock-only. Signs a pey webhook for a transfer and runs the real handler. */
export async function POST(request: Request) {
  if (peyMode() !== "mock") return Response.json({ error: "solo en PEY_MODE=mock" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { transferId?: string } | null;
  const transferId = body?.transferId;
  if (!transferId) return Response.json({ error: "falta transferId" }, { status: 400 });
  const transfer = await db().transfer(transferId);
  if (!transfer) return Response.json({ error: "no existe" }, { status: 404 });
  await simulatePayment(transferId);
  return Response.json({ ok: true });
}
