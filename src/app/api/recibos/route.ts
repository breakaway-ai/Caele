import { currentProfile } from "@/lib/auth/current";
import { aiModel } from "@/lib/env";
import { readReceipt } from "@/lib/ai/receipt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const profile = await currentProfile();
  if (!profile) return Response.json({ error: "Necesitas entrar." }, { status: 401 });
  const form = await request.formData();
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Falta la imagen." }, { status: 400 });
  if (!file.type.startsWith("image/")) return Response.json({ error: "Tiene que ser una imagen." }, { status: 400 });
  if (!aiModel()) {
    return Response.json({ error: "La lectura de tickets no está activada. Llena el gasto a mano; la foto sí se guarda." });
  }
  const draft = await readReceipt(new Uint8Array(await file.arrayBuffer()), file.type);
  if (!draft) return Response.json({ error: "No pude leer el ticket. Captura los platillos a mano." });
  const pesos = (cents: number) => (cents / 100).toFixed(2);
  return Response.json({
    amount: pesos(draft.totalCents),
    description: draft.description,
    merchant: draft.merchant,
    category: draft.category,
    spentOn: draft.spentOn,
    notes: null,
    total: pesos(draft.totalCents),
    tax: draft.taxCents ? pesos(draft.taxCents) : "",
    tip: draft.tipCents ? pesos(draft.tipCents) : "",
    discount: draft.discountCents ? pesos(draft.discountCents) : "",
    differenceCents: draft.differenceCents,
    items: draft.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      line: pesos(item.lineCents),
    })),
  });
}
