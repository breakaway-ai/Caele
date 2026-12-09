import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import { CATEGORIES, type CategoryId } from "@/lib/domain/categories";
import { parsePesos } from "@/lib/domain/money";
import { aiModel } from "@/lib/env";

const schema = z.object({
  totalPesos: z.number(),
  description: z.string(),
  category: z.enum(CATEGORIES.map((item) => item.id) as [CategoryId, ...CategoryId[]]),
  spentOn: z.string().nullable(),
  notes: z.string().nullable(),
});

export type ReceiptDraft = {
  amountCents: number;
  description: string;
  category: CategoryId;
  spentOn: string | null;
  notes: string | null;
};

export async function readReceipt(image: Uint8Array, mediaType: string): Promise<ReceiptDraft | null> {
  const model = aiModel();
  if (!model) return null;
  try {
    const { output } = await generateText({
      model: model as LanguageModel,
      output: Output.object({ schema }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Lee este ticket de México. Devuelve el total a pagar en pesos, una descripción corta en español, la categoría, la fecha YYYY-MM-DD si se ve, y una nota breve si hay propina o algo que importe. No inventes el total.",
            },
            { type: "image", image, mediaType },
          ],
        },
      ],
    });
    const cents = output ? parsePesos(String(output.totalPesos)) : null;
    if (!output || cents === null || cents <= 0) return null;
    const spentOn = output.spentOn && /^\d{4}-\d{2}-\d{2}$/.test(output.spentOn) ? output.spentOn : null;
    return {
      amountCents: cents,
      description: output.description.slice(0, 80) || "Ticket",
      category: output.category,
      spentOn,
      notes: output.notes?.slice(0, 240) ?? null,
    };
  } catch (error) {
    console.error("[recibos] no leí el ticket", error);
    return null;
  }
}
