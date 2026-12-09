import { applyWebhook } from "@/lib/service/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const raw = await request.text();
  const outcome = await applyWebhook(raw, request.headers);
  return Response.json(outcome.body, { status: outcome.status });
}
