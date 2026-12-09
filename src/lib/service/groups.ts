import type { Activity, Group, GroupMember, Profile } from "@/lib/data/types";
import { AppError, db, requireGroupAccess } from "./common";
import { ensurePerson, findOrCreatePerson } from "./people";

function token() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

export async function createGroup(profile: Profile, name: string) {
  const trimmed = name.trim();
  if (trimmed.length < 2) throw new AppError("Ponle un nombre al grupo.");
  const person = await ensurePerson(profile);
  const now = new Date().toISOString();
  const group: Group = {
    id: crypto.randomUUID(),
    name: trimmed.slice(0, 60),
    createdBy: profile.id,
    simplifyDebts: true,
    inviteToken: token(),
    createdAt: now,
  };
  const owner: GroupMember = {
    id: crypto.randomUUID(),
    groupId: group.id,
    personId: person.id,
    role: "owner",
    createdAt: now,
  };
  await db().insertGroup(group, owner);
  await db().insertActivity({
    id: crypto.randomUUID(),
    groupId: group.id,
    actorPersonId: person.id,
    kind: "group",
    summary: `${person.displayName} creó el grupo ${group.name}`,
    visiblePersonIds: [person.id],
    createdAt: now,
  });
  return group;
}

export async function addMember(
  profile: Profile,
  groupId: string,
  input: { name: string; email: string | null; phone10: string | null },
) {
  const { person: me, group } = await requireGroupAccess(profile, groupId);
  const person = await findOrCreatePerson(input);
  if (await db().memberInGroup(groupId, person.id)) throw new AppError(`${person.displayName} ya está en el grupo.`);
  const now = new Date().toISOString();
  await db().insertMember({
    id: crypto.randomUUID(),
    groupId,
    personId: person.id,
    role: "member",
    createdAt: now,
  });
  await db().insertFriendship({ ownerId: profile.id, personId: person.id, createdAt: now });
  if (person.profileId && person.profileId !== profile.id) {
    const mine = await db().personByProfile(profile.id);
    if (mine) await db().insertFriendship({ ownerId: person.profileId, personId: mine.id, createdAt: now });
  }
  await db().insertActivity(activity(group.id, me.id, [me.id, person.id], `${me.displayName} agregó a ${person.displayName}`, now));
  return person;
}

export async function joinByInvite(profile: Profile, inviteToken: string) {
  const group = await db().groupByInvite(inviteToken);
  if (!group) throw new AppError("Este enlace ya no sirve.");
  const person = await ensurePerson(profile);
  if (await db().memberInGroup(group.id, person.id)) return group;
  const now = new Date().toISOString();
  await db().insertMember({
    id: crypto.randomUUID(),
    groupId: group.id,
    personId: person.id,
    role: "member",
    createdAt: now,
  });
  await db().insertActivity(activity(group.id, person.id, [person.id], `${person.displayName} se unió a ${group.name}`, now));
  return group;
}

export async function setSimplify(profile: Profile, groupId: string, simplify: boolean) {
  const { group, person } = await requireGroupAccess(profile, groupId);
  group.simplifyDebts = simplify;
  await db().updateGroup(group);
  const now = new Date().toISOString();
  await db().insertActivity(
    activity(
      group.id,
      person.id,
      [person.id],
      simplify ? `${person.displayName} activó simplificar deudas` : `${person.displayName} muestra cada deuda por separado`,
      now,
    ),
  );
}

function activity(groupId: string, actorPersonId: string, visible: string[], summary: string, createdAt: string): Activity {
  return {
    id: crypto.randomUUID(),
    groupId,
    actorPersonId,
    kind: "group",
    summary,
    visiblePersonIds: visible,
    createdAt,
  };
}
