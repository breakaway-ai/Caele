import type { Person, Profile } from "@/lib/data/types";
import { toPhone10 } from "@/lib/domain/phone";
import { AppError, db } from "./common";

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

/**
 * Read path. Reuses the request session when one exists.
 * Creates the person only if sign-in never did, and does not update an existing row.
 */
export async function loadPerson(profile: Profile): Promise<Person> {
  const known = await lookupSessionPerson(profile.id);
  if (known) return known;
  if (known === null) return ensurePerson(profile);
  const existing = await db().personByProfile(profile.id);
  if (existing) return existing;
  return ensurePerson(profile);
}

async function lookupSessionPerson(profileId: string): Promise<Person | null | undefined> {
  const { sessionPerson } = await import("@/lib/auth/current");
  return sessionPerson(profileId);
}

export async function ensurePerson(profile: Profile): Promise<Person> {
  const existing = await db().personByProfile(profile.id);
  if (existing) {
    if (
      existing.displayName !== profile.displayName ||
      existing.email !== profile.email ||
      existing.phone10 !== profile.phone10
    ) {
      await db().updatePerson(existing.id, {
        displayName: profile.displayName,
        email: profile.email,
        phone10: profile.phone10,
      });
    }
    return { ...existing, displayName: profile.displayName, email: profile.email, phone10: profile.phone10 };
  }

  const byEmail = await db().personByEmail(profile.email);
  if (byEmail && !byEmail.profileId) {
    await claim(byEmail, profile);
    return { ...byEmail, profileId: profile.id, displayName: profile.displayName, email: profile.email, phone10: profile.phone10 ?? byEmail.phone10 };
  }

  const byPhone = profile.phone10 ? await db().personByPhone(profile.phone10) : null;
  if (byPhone && !byPhone.profileId && (!byPhone.email || byPhone.email === profile.email)) {
    await claim(byPhone, profile);
    return { ...byPhone, profileId: profile.id, displayName: profile.displayName, email: profile.email, phone10: profile.phone10 };
  }

  const person: Person = {
    id: crypto.randomUUID(),
    profileId: profile.id,
    displayName: profile.displayName,
    email: profile.email,
    phone10: profile.phone10,
    createdAt: new Date().toISOString(),
  };
  await db().insertPerson(person);
  return person;
}

async function claim(person: Person, profile: Profile) {
  await db().updatePerson(person.id, {
    profileId: profile.id,
    displayName: profile.displayName,
    email: profile.email,
    phone10: profile.phone10 ?? person.phone10,
  });
  if (profile.phone10) {
    const other = await db().personByPhone(profile.phone10);
    if (other && other.id !== person.id && !other.profileId) await db().mergePeople(other.id, person.id);
  }
  const owners = await db().friendOwners(person.id);
  for (const row of owners) {
    if (row.ownerId === profile.id) continue;
    const ownerPerson = await db().personByProfile(row.ownerId);
    if (!ownerPerson) continue;
    await db().insertFriendship({ ownerId: profile.id, personId: ownerPerson.id, createdAt: new Date().toISOString() });
  }
}

export async function findOrCreatePerson(input: {
  name: string;
  email: string | null;
  phone10: string | null;
}): Promise<Person> {
  const name = input.name.trim();
  if (name.length < 2) throw new AppError("Escribe el nombre.");
  if (!input.email && !input.phone10) throw new AppError("Hace falta un correo o un celular.");
  if (input.email) {
    const found = await db().personByEmail(input.email);
    if (found) return found;
  }
  if (input.phone10) {
    const found = await db().personByPhone(input.phone10);
    if (found) return found;
  }
  const person: Person = {
    id: crypto.randomUUID(),
    profileId: null,
    displayName: name,
    email: input.email,
    phone10: input.phone10,
    createdAt: new Date().toISOString(),
  };
  await db().insertPerson(person);
  return person;
}

export function readContact(form: { name: string; email: string; phone: string }) {
  const email = form.email.trim() ? normalizeEmail(form.email) : null;
  if (form.email.trim() && !email) throw new AppError("Ese correo no parece válido.");
  const phone10 = form.phone.trim() ? toPhone10(form.phone) : null;
  if (form.phone.trim() && !phone10) throw new AppError("El celular tiene que ser de 10 dígitos.");
  return { name: form.name, email, phone10 };
}

export async function addFriend(profile: Profile, input: { name: string; email: string | null; phone10: string | null }) {
  const me = await ensurePerson(profile);
  const person = await findOrCreatePerson(input);
  if (person.id === me.id) throw new AppError("Esa persona eres tú.");
  const now = new Date().toISOString();
  await db().insertFriendship({ ownerId: profile.id, personId: person.id, createdAt: now });
  if (person.profileId && person.profileId !== profile.id) {
    await db().insertFriendship({ ownerId: person.profileId, personId: me.id, createdAt: now });
  }
  return person;
}
