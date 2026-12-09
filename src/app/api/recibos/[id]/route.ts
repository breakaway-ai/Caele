import { currentProfile } from "@/lib/auth/current";
import { db } from "@/lib/service/common";
import { ensurePerson } from "@/lib/service/people";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await currentProfile();
  if (!profile) return new Response("Necesitas entrar.", { status: 401 });
  const { id } = await context.params;
  const expense = await db().expense(id);
  if (!expense?.receiptPath || expense.deletedAt) return new Response("No hay recibo.", { status: 404 });
  const me = await ensurePerson(profile);
  if (expense.groupId) {
    const member = await db().memberInGroup(expense.groupId, me.id);
    if (!member) return new Response("No puedes ver este recibo.", { status: 403 });
  } else {
    const shares = await db().sharesFor([expense.id]);
    const payers = await db().payersFor([expense.id]);
    const allowed = new Set([...shares.map((share) => share.personId), ...payers.map((payer) => payer.personId)]);
    if (!allowed.has(me.id)) return new Response("No puedes ver este recibo.", { status: 403 });
  }
  const file = await db().readReceipt(expense.receiptPath);
  if (!file) return new Response("No hay recibo.", { status: 404 });
  return new Response(Buffer.from(file.bytes), {
    headers: { "content-type": file.contentType, "cache-control": "private, max-age=3600" },
  });
}
