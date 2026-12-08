import { applyWebhook } from "@/lib/service/settlements";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const raw = await request.text();
  const outcome = await applyWebhook(raw, request.headers);
  return Response.json(outcome.body, { status: outcome.status });
}
