import type { Person, Profile } from "@/lib/data/types";
import { toPhone10 } from "@/lib/domain/phone";
import type { PickablePerson } from "@/lib/people/pick";
import { AppError, db } from "./common";

export type PersonPick = { personId: string } | { name: string; email: string | null; phone10: string | null };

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

export async function addFriend(profile: Profile, input: PersonPick) {
  const me = await ensurePerson(profile);
  const person = await resolvePerson(profile, input);
  if (person.id === me.id) throw new AppError("Esa persona eres tú.");
  const now = new Date().toISOString();
  await db().insertFriendship({ ownerId: profile.id, personId: person.id, createdAt: now });
  if (person.profileId && person.profileId !== profile.id) {
    await db().insertFriendship({ ownerId: person.profileId, personId: me.id, createdAt: now });
  }
  return person;
}

export function personFromForm(formData: { get(name: string): FormDataEntryValue | null }): PersonPick {
  const personId = String(formData.get("personId") ?? "").trim();
  if (personId) return { personId };
  return readContact({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  });
}

/**
 * People this user already shares a group with, plus their own friendships.
 * Ids are taken only from those rows, so someone from a group they don't belong to is never loaded.
 */
export async function knownFriends(
  profile: Profile,
  options?: { excludePersonIds?: readonly string[]; excludeFriends?: boolean },
): Promise<PickablePerson[]> {
  const me = await loadPerson(profile);
  const { ids, friendIds } = await circle(profile, me.id);
  const excluded = new Set(options?.excludePersonIds ?? []);
  excluded.add(me.id);
  if (options?.excludeFriends) {
    for (const id of friendIds) excluded.add(id);
  }
  for (const id of excluded) ids.delete(id);
  if (ids.size === 0) return [];
  const people = await db().people([...ids]);
  return people
    .filter((person) => ids.has(person.id))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "es"))
    .map((person) => ({
      id: person.id,
      name: person.displayName,
      email: person.email,
      phone10: person.phone10,
    }));
}

export async function resolvePerson(profile: Profile, input: PersonPick): Promise<Person> {
  if ("personId" in input) return requireKnownPerson(profile, input.personId);
  return findOrCreatePerson(input);
}

async function requireKnownPerson(profile: Profile, personId: string): Promise<Person> {
  const id = personId.trim();
  const me = await loadPerson(profile);
  if (!id) throw new AppError("Esa persona no está entre tus contactos.");
  if (id === me.id) throw new AppError("Esa persona eres tú.");
  const { ids } = await circle(profile, me.id);
  if (!ids.has(id)) throw new AppError("Esa persona no está entre tus contactos.");
  const person = await db().person(id);
  if (!person) throw new AppError("Esa persona no está entre tus contactos.");
  return person;
}

async function circle(profile: Profile, meId: string) {
  const [groups, friendRows] = await Promise.all([db().groupsForPerson(meId), db().friendships(profile.id)]);
  const memberships = groups.length ? await db().membersInGroups(groups.map((group) => group.id)) : [];
  const ids = new Set<string>();
  for (const member of memberships) ids.add(member.personId);
  const friendIds = new Set(friendRows.map((row) => row.personId));
  for (const id of friendIds) ids.add(id);
  ids.delete(meId);
  friendIds.delete(meId);
  return { ids, friendIds };
}
