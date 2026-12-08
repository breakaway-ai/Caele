import { db } from "@/lib/service/common";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = new URL(request.url).searchParams.get("t");
  const transfer = await db().transfer(id);
  if (!transfer?.qrImage || !token || token !== transfer.qrToken) {
    return new Response("No encontrado", { status: 404 });
  }
  const bytes = Buffer.from(transfer.qrImage, "base64");
  return new Response(bytes, {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=60" },
  });
}
