import { getRepo } from "@/lib/data";
import type { Person, Profile } from "@/lib/data/types";

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export function db() {
  return getRepo();
}

export function messageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  const raw = error instanceof Error ? error.message.trim() : "";
  if (!raw) return "No se pudo completar.";
  const friendly = friendlyDbMessage(raw);
  if (friendly) return friendly;
  if (looksTechnical(raw)) return "No se pudo guardar. Revisa los datos e intenta de nuevo.";
  return raw;
}

function friendlyDbMessage(raw: string): string | null {
  const text = raw.toLowerCase();
  if (text.includes("receipt_assignments_units") || (text.includes("units") && text.includes("check constraint"))) {
    return "Las unidades tienen que ser enteros mayores a cero.";
  }
  if (text.includes("receipt_items_pkey") || text.includes("duplicate key")) {
    return "Ese intento se quedó a medias. Vuelve a guardar; no se duplica el gasto.";
  }
  if (text.includes("demo_charge") || text.includes("process.env") || /[a-z0-9_]+_cents/.test(text)) {
    return "No se pudo completar.";
  }
  if (text.includes("already registered") || text.includes("user already")) return "Ese correo ya tiene cuenta.";
  if (text.includes("password") && text.includes("at least")) return "La contraseña necesita al menos 8 caracteres.";
  return null;
}

function looksTechnical(raw: string): boolean {
  return /violat|constraint|duplicate key|syntax error|relation |column |jwt|supabase|fetch failed|econn|pkey|check constraint/i.test(raw);
}

export function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")
  );
}

export async function requirePerson(profile: Profile): Promise<Person> {
  const { loadPerson } = await import("./people");
  return loadPerson(profile);
}

export async function requireGroupAccess(profile: Profile, groupId: string) {
  const person = await requirePerson(profile);
  const member = await db().memberInGroup(groupId, person.id);
  if (!member) throw new AppError("No estás en este grupo.");
  const group = await db().group(groupId);
  if (!group) throw new AppError("No encontramos el grupo.");
  return { person, member, group };
}
