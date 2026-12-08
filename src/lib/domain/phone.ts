/**
 * Mexican mobiles on WhatsApp arrive as 52 + optional 1 + 10 digits.
 * CoDi push needs exactly 10 digits, without the country code.
 * A bare 10-digit string is accepted only when the caller already knows it is Mexican
 * (a form field). WhatsApp ids that are not 52/521 return null so we never charge
 * a foreign number as if it were Mexican.
 */
export function toPhone10(input: string, source: "form" | "whatsapp" = "form"): string | null {
  const digits = input.replace(/\D/g, "");
  if (source === "whatsapp") {
    if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
    if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
    return null;
  }
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
  return null;
}

export function toE164(phone10: string): string {
  return `+52${phone10}`;
}

/** WhatsApp Cloud API `to`: country code plus 10 digits, no plus. */
export function toWaId(phone10: string): string {
  return `52${phone10}`;
}

export function formatPhone(phone10: string): string {
  if (phone10.length !== 10) return phone10;
  return `${phone10.slice(0, 2)} ${phone10.slice(2, 6)} ${phone10.slice(6)}`;
}
