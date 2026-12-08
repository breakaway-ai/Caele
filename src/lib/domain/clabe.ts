/**
 * Banxico CLABE check digit: for each of the first 17 digits,
 * (digit * weight) mod 10, weights cycling 3, 7, 1. The check digit is
 * (10 - (sum mod 10)) mod 10.
 */
export function clabeCheckDigit(first17: string): number {
  const weights = [3, 7, 1];
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    sum += (Number(first17[i]) * weights[i % 3]) % 10;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidClabe(input: string): boolean {
  const digits = input.replace(/\s/g, "");
  if (!/^[0-9]{18}$/.test(digits)) return false;
  return clabeCheckDigit(digits.slice(0, 17)) === Number(digits[17]);
}

export function normalizeClabe(input: string): string | null {
  const digits = input.replace(/\s/g, "");
  return isValidClabe(digits) ? digits : null;
}

export function clabeLast4(clabe: string): string {
  return clabe.slice(-4);
}
