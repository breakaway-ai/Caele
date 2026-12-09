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
  if (error instanceof Error && error.message) return error.message;
  return "No se pudo completar.";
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
  const { ensurePerson } = await import("./people");
  return ensurePerson(profile);
}

export async function requireGroupAccess(profile: Profile, groupId: string) {
  const person = await requirePerson(profile);
  const member = await db().memberInGroup(groupId, person.id);
  if (!member) throw new AppError("No estás en este grupo.");
  const group = await db().group(groupId);
  if (!group) throw new AppError("No encontramos el grupo.");
  return { person, member, group };
}
