import QRCode from "qrcode";

const PNG_SIGNATURE = "89504e470d0a1a0a";

/**
 * pey sometimes returns a PNG with a data-url prefix or line breaks, and sometimes
 * something that is not a PNG at all. Only a real PNG is safe to show.
 */
export function decodeQrPng(raw: string | null | undefined): Buffer | null {
  if (!raw) return null;
  const cleaned = raw.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "").replace(/\s/g, "");
  if (!cleaned) return null;
  try {
    const png = Buffer.from(cleaned, "base64");
    if (png.subarray(0, 8).toString("hex") !== PNG_SIGNATURE) return null;
    return png;
  } catch {
    return null;
  }
}

/** Draws the CoDi payload ourselves. pey's PNG can be missing or unusable. */
export async function renderCodiQr(payload: string): Promise<Buffer | null> {
  const text = payload.trim();
  // A real CoDi payload is a long JSON string. Short placeholders are not a code.
  if (text.length < 20) return null;
  try {
    return await QRCode.toBuffer(text, {
      type: "png",
      errorCorrectionLevel: "L",
      margin: 2,
      width: 640,
    });
  } catch (error) {
    console.error("[pey] no se pudo dibujar el QR", error);
    return null;
  }
}
