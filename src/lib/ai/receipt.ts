import { generateText, Output, type LanguageModel } from "ai";
import { aiModel } from "@/lib/env";
import { mapReceiptExtraction, receiptExtractionSchema, type MappedReceipt, type ReceiptExtraction } from "./receipt-schema";

const PROMPT = [
  "Lee este ticket de un restaurante o comercio en México.",
  "Devuelve el comercio, la fecha YYYY-MM-DD si se ve, la categoría, cada platillo o producto con cantidad, precio unitario y precio de la línea, el subtotal, el IVA u otro impuesto, la propina, los descuentos y el total.",
  "Los montos van en pesos, no en centavos. No inventes platillos que no estén escritos. Si un número no se lee, usa 0.",
].join(" ");

export type ReceiptGenerator = (image: Uint8Array, mediaType: string) => Promise<ReceiptExtraction | null>;

async function generateWithGateway(image: Uint8Array, mediaType: string): Promise<ReceiptExtraction | null> {
  const model = aiModel();
  if (!model) return null;
  const { output } = await generateText({
    model: model as LanguageModel,
    output: Output.object({ schema: receiptExtractionSchema }),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          { type: "image", image, mediaType },
        ],
      },
    ],
  });
  return output ?? null;
}

/** Reads a ticket. Pass `generate` in tests so the model is not called. */
export async function extractReceipt(
  image: Uint8Array,
  mediaType: string,
  generate: ReceiptGenerator = generateWithGateway,
): Promise<MappedReceipt | null> {
  try {
    const output = await generate(image, mediaType);
    if (!output) return null;
    return mapReceiptExtraction(output);
  } catch (error) {
    console.error("[recibos] no leí el ticket", error);
    return null;
  }
}

export async function readReceipt(image: Uint8Array, mediaType: string): Promise<MappedReceipt | null> {
  if (!aiModel()) return null;
  return extractReceipt(image, mediaType);
}
