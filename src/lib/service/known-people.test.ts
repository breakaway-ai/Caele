import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setRepo } from "@/lib/data";
import { MockRepo } from "@/lib/data/mock-repo";
import { IDS } from "@/lib/data/seed";
import type { Person, Profile } from "@/lib/data/types";
import { addMember } from "./groups";
import { addFriend, knownFriends, personFromForm } from "./people";

const strangerId = "55555555-5555-4555-8555-555555555551";
const strangerGroup = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa99";

let dir = "";
let repo: MockRepo;
let file = "";

describe("personas que ya conoces", () => {
  beforeEach(async () => {
    process.env.DATA_MODE = "mock";
    dir = await mkdtemp(path.join(tmpdir(), "caele-people-"));
    file = path.join(dir, "caele.json");
    repo = new MockRepo(file);
    setRepo(repo);
  });

  afterEach(async () => {
    setRepo(null);
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("lists people from the user's groups and friendships, not from other groups", async () => {
    const vale = await profile(IDS.vale);
    await plantStranger();

    const all = await knownFriends(vale);
    expect(all.map((person) => person.id)).toEqual([IDS.anaP, IDS.luisP, IDS.sofiP]);
    expect(all.some((person) => person.id === strangerId || person.id === IDS.valeP)).toBe(false);

    const forDepa = await knownFriends(vale, { excludePersonIds: [IDS.valeP, IDS.anaP] });
    expect(forDepa.map((person) => person.id)).toEqual([IDS.luisP, IDS.sofiP]);

    const notYetFriends = await knownFriends(vale, { excludeFriends: true });
    expect(notYetFriends).toEqual([]);
  });

  it("adds a known friend to another group without a new person row", async () => {
    const vale = await profile(IDS.vale);
    const before = await peopleRows();
    const added = await addMember(vale, IDS.depa, { personId: IDS.luisP });

    expect(added.id).toBe(IDS.luisP);
    expect(added.displayName).toBe("Luis Ortega");
    expect(await repo.memberInGroup(IDS.depa, IDS.luisP)).toBeTruthy();
    const after = await peopleRows();
    expect(after).toHaveLength(before.length);
    expect(after.find((person) => person.id === IDS.luisP)?.displayName).toBe("Luis Ortega");
  });

  it("rejects a person from a group the user is not in, and rejects themself", async () => {
    const vale = await profile(IDS.vale);
    await plantStranger();
    const before = await peopleRows();

    await expect(addMember(vale, IDS.depa, { personId: strangerId })).rejects.toThrow("no está entre tus contactos");
    await expect(addFriend(vale, { personId: strangerId })).rejects.toThrow("no está entre tus contactos");
    await expect(addMember(vale, IDS.depa, { personId: IDS.valeP })).rejects.toThrow("Esa persona eres tú.");
    expect(await repo.memberInGroup(IDS.depa, strangerId)).toBeNull();
    expect(await peopleRows()).toHaveLength(before.length);
  });

  it("still creates one person when the name and phone are new, and reuses them by phone", async () => {
    const vale = await profile(IDS.vale);
    const created = await addMember(vale, IDS.depa, { name: "Nico Paz", email: null, phone10: "5511111111" });
    const again = await addMember(vale, IDS.cena, { name: "Nicolás", email: null, phone10: "5511111111" });

    expect(again.id).toBe(created.id);
    expect((await repo.person(created.id))?.displayName).toBe("Nico Paz");
    expect(await repo.memberInGroup(IDS.depa, created.id)).toBeTruthy();
    expect(await repo.memberInGroup(IDS.cena, created.id)).toBeTruthy();
    expect((await peopleRows()).filter((person) => person.phone10 === "5511111111")).toHaveLength(1);
  });

  it("turns a groupmate who is not a friend yet into a friend without duplicating the person", async () => {
    const vale = await profile(IDS.vale);
    const nico = await plantGroupmate();
    const suggestions = await knownFriends(vale, { excludeFriends: true });
    expect(suggestions.map((person) => person.id)).toEqual([nico.id]);

    const added = await addFriend(vale, { personId: nico.id });
    expect(added.id).toBe(nico.id);
    expect((await repo.friendships(vale.id)).some((row) => row.personId === nico.id)).toBe(true);
    expect((await peopleRows()).filter((person) => person.phone10 === "5510101010")).toHaveLength(1);
  });

  it("prefers the picked person id over a typed phone", () => {
    const form = new FormData();
    form.set("personId", IDS.luisP);
    form.set("name", "Otra");
    form.set("phone", "no-es-celular");
    expect(personFromForm(form)).toEqual({ personId: IDS.luisP });

    const typed = new FormData();
    typed.set("personId", "  ");
    typed.set("name", "Nico Paz");
    typed.set("email", "");
    typed.set("phone", "55 1111 1111");
    expect(personFromForm(typed)).toEqual({ name: "Nico Paz", email: null, phone10: "5511111111" });
  });
});

async function profile(id: string): Promise<Profile> {
  const found = await repoProfile(id);
  if (!found) throw new Error("falta la semilla");
  return found;
}

async function repoProfile(id: string) {
  return new MockRepo(file).profile(id);
}

function peopleRows() {
  return readFile(file, "utf8").then((raw) => JSON.parse(raw).people as Person[]);
}

async function plantStranger() {
  const now = new Date().toISOString();
  await repo.insertPerson({
    id: strangerId,
    profileId: null,
    displayName: "Extraño Ajeno",
    email: "ajeno@example.com",
    phone10: "5599999999",
    createdAt: now,
  });
  await repo.insertGroup(
    {
      id: strangerGroup,
      name: "Ajeno",
      createdBy: IDS.ana,
      simplifyDebts: true,
      inviteToken: "grupo-ajeno",
      createdAt: now,
    },
    {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99",
      groupId: strangerGroup,
      personId: strangerId,
      role: "owner",
      createdAt: now,
    },
  );
}

async function plantGroupmate() {
  const now = new Date().toISOString();
  const person: Person = {
    id: "55555555-5555-4555-8555-555555555552",
    profileId: null,
    displayName: "Nico Paz",
    email: null,
    phone10: "5510101010",
    createdAt: now,
  };
  await repo.insertPerson(person);
  await repo.insertMember({
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb98",
    groupId: IDS.oaxaca,
    personId: person.id,
    role: "member",
    createdAt: now,
  });
  return person;
}
